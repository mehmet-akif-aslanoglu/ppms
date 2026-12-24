import { Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { NonNullableFormBuilder, ReactiveFormsModule, ValidatorFn } from '@angular/forms';
import { Router } from '@angular/router';
import { LucideCalendarX, LucideUser, LucideX } from '@lucide/angular';
import { filter, forkJoin, map, of, startWith, switchMap } from 'rxjs';
import { formatDatum, parseDatum, sortierwert } from '../../core/datum';
import { heute } from '../../core/heute';
import {
  BERATER,
  Leistung,
  Member,
  NeuerTermin,
  Tagesplan,
  Termin,
  memberKey,
  memberName,
  memberNr,
} from '../../core/models';
import { MemberService, TerminService, DienstplanService } from '../../core/services';
import { DAUERN, anwesende, freieZeiten, ganztags, inOeffnungszeit } from '../../core/termine';
import { SatzPipe, TPipe } from '../../i18n/pipes';
import { DialogRahmen } from '../../shared/dialoge';
import { MeldungService } from '../../shared/meldung';
import { datumGueltig, fehler, pflicht } from '../../shared/pruefungen';
import { Textfeld } from '../../shared/textfeld';

export interface TerminDialogDaten {
  leistungen: Leistung[];
  /** Gesetzt beim Bearbeiten. */
  termin?: Termin;
  /** Was beim Anlegen schon feststeht. */
  vorgabe?: Partial<NeuerTermin>;
}

/** Der gespeicherte Termin, oder „absagen“, wenn der Termin abgesagt werden soll. */
export type TerminDialogErgebnis = Termin | 'absagen';

const AUSSERHALB = 'Außerhalb der Öffnungszeiten';

@Component({
  selector: 'app-termin-dialog',
  imports: [
    ReactiveFormsModule,
    DialogRahmen,
    Textfeld,
    TPipe,
    SatzPipe,
    LucideCalendarX,
    LucideUser,
    LucideX,
  ],
  templateUrl: './termin-dialog.html',
  styleUrl: './termin-dialog.css',
})
export class TerminDialog {
  private readonly ref = inject<DialogRef<TerminDialogErgebnis>>(DialogRef);
  private readonly router = inject(Router);
  private readonly members = inject(MemberService);
  private readonly termine = inject(TerminService);
  private readonly dienstplan = inject(DienstplanService);
  private readonly meldung = inject(MeldungService);
  private readonly daten = inject<TerminDialogDaten>(DIALOG_DATA);

  protected readonly termin = this.daten.termin;
  private readonly start: Partial<NeuerTermin> = this.termin ?? this.daten.vorgabe ?? {};

  /** Ausgeblendete Leistungen bleiben nur bei dem Termin wählbar, der sie schon hat. */
  protected readonly leistungen = this.daten.leistungen.filter(
    (l) => l.aktiv || l.id === this.termin?.leistungId,
  );
  protected readonly dauern = DAUERN;
  protected readonly nr = memberNr;
  protected readonly mitgliedName = memberName;

  /** Das gewählte Mitglied, oder null bei einer Person ohne Mitgliedschaft. */
  protected readonly mitglied = signal(this.start.mitglied ?? null);

  private readonly ersteLeistung =
    this.leistungen.find((l) => l.id === this.start.leistungId) ?? this.leistungen[0];

  /** Ein alter Termin darf sein Datum behalten, ein neues Datum muss ab heute sein. */
  private readonly datumMoeglich: ValidatorFn = (control) => {
    const tag = parseDatum(control.value);
    if (!tag) return datumGueltig(control);
    const datum = formatDatum(tag);
    if (datum === this.termin?.datum) return null;
    return sortierwert(datum) < sortierwert(heute())
      ? fehler({ satz: 'nichtVor', werte: { datum: heute() } })
      : null;
  };

  private readonly fb = inject(NonNullableFormBuilder);
  protected readonly form = this.fb.group({
    name: [this.start.name ?? '', pflicht],
    telefon: this.start.telefon ?? '',
    leistungId: this.ersteLeistung?.id ?? '',
    berater: this.fb.control<string | null>(this.start.berater ?? null),
    datum: [this.start.datum ?? heute(), this.datumMoeglich],
    dauer: this.start.dauer ?? this.ersteLeistung?.dauer ?? DAUERN[0],
    von: [this.start.von ?? '', pflicht],
    notiz: this.start.notiz ?? '',
  });

  protected readonly berater = BERATER;

  /** Freie Anfangszeiten für Person, Tag und Dauer, oder null, solange kein gültiger Tag da ist. */
  protected readonly zeiten = signal<string[] | null>(null);
  /** Dieselben Zeiten für die Auswahl: zuerst in der Öffnungszeit, dann außerhalb. */
  protected readonly zeitgruppen = signal<{ titel: string; zeiten: string[] }[]>([]);
  /** Der Dienstplan des gewählten Tages, für passende Fehlertexte. */
  private readonly plan = signal<Tagesplan | null>(null);
  /** Die zuletzt gewünschte Zeit. Sie kommt zurück, sobald sie wieder passt, z. B. nach kürzerer Dauer. */
  private wunschzeit = this.start.von ?? '';
  /** Für welchen Wunsch die Zeiten zuletzt geladen wurden, siehe zeitwunsch(). */
  private geladenFuer: string | null = null;
  /** Die gewählte Zeit passt nach einer Änderung nicht mehr. */
  protected readonly zeitVerfallen = signal(false);

  protected readonly treffer = toSignal(
    this.form.controls.name.valueChanges.pipe(
      switchMap((text) =>
        this.mitglied() || text.trim().length < 2 ? of([]) : this.members.search(text),
      ),
      map((mitglieder) => mitglieder.slice(0, 4)),
    ),
    { initialValue: [] as Member[] },
  );

  constructor() {
    const { leistungId, dauer, von } = this.form.controls;
    // Muss vor form.valueChanges stehen, damit setzeZeiten() die neue Wahl schon kennt.
    von.valueChanges.pipe(takeUntilDestroyed()).subscribe((zeit) => {
      this.wunschzeit = zeit;
      this.zeitVerfallen.set(false);
    });
    leistungId.valueChanges.pipe(takeUntilDestroyed()).subscribe((id) => {
      const leistung = this.leistungen.find((l) => l.id === id);
      if (leistung) dauer.setValue(leistung.dauer);
    });
    this.form.valueChanges
      .pipe(
        startWith(null),
        // Name, Telefon und Notiz ändern an den freien Zeiten nichts.
        filter(() => this.geladenFuer !== this.zeitwunsch()),
        switchMap(() => this.ladeZeiten()),
        takeUntilDestroyed(),
      )
      .subscribe((zeiten) => this.setzeZeiten(zeiten));
  }

  /** Wovon die freien Zeiten abhängen, als vergleichbarer Text. */
  private zeitwunsch(): string {
    const { berater, datum, dauer } = this.form.getRawValue();
    return [berater, datum, dauer].join('|');
  }

  private ladeZeiten() {
    this.geladenFuer = this.zeitwunsch();
    const { berater, datum, dauer } = this.form.getRawValue();
    const tag = parseDatum(datum);
    if (!tag || this.form.controls.datum.invalid) return of(null);
    const tagText = formatDatum(tag);
    return forkJoin([
      this.termine.list(tagText, tagText),
      this.dienstplan.list(tagText, tagText),
    ]).pipe(
      map(([termine, [plan]]) => {
        this.plan.set(plan);
        const andere = termine.filter((t) => t.id !== this.termin?.id);
        const zeiten = freieZeiten({ berater, dauer }, andere, plan);
        // Seine eigene Zeit behält der Termin auch dann, wenn sich der Dienstplan geändert hat.
        const alt = this.termin;
        const bleibt = alt?.datum === tagText && alt.dauer === dauer && alt.berater === berater;
        return bleibt ? [...new Set([...zeiten, alt.von])].sort() : zeiten;
      }),
    );
  }

  private setzeZeiten(zeiten: string[] | null): void {
    const { von } = this.form.controls;
    this.zeiten.set(zeiten);
    this.zeitgruppen.set(this.gruppiere(zeiten ?? []));
    if (!zeiten || !this.wunschzeit) return;
    const passt = zeiten.includes(this.wunschzeit);
    this.zeitVerfallen.set(!passt);
    von.setValue(passt ? this.wunschzeit : '', { emitEvent: false });
  }

  private gruppiere(zeiten: string[]) {
    const { datum, dauer } = this.form.getRawValue();
    const offen = (von: string) => inOeffnungszeit(datum, { von, dauer });
    return [
      { titel: 'Öffnungszeit', zeiten: zeiten.filter(offen) },
      { titel: AUSSERHALB, zeiten: zeiten.filter((von) => !offen(von)) },
    ].filter((gruppe) => gruppe.zeiten.length > 0);
  }

  /** Erlaubt, aber eine Ausnahme: Der Dialog zeigt dann einen Hinweis. */
  protected get ausserhalbGewaehlt(): boolean {
    const { value } = this.form.controls.von;
    return this.zeitgruppen().some((g) => g.titel === AUSSERHALB && g.zeiten.includes(value));
  }

  protected get zeitFehler(): string | null {
    const { von } = this.form.controls;
    const plan = this.plan();
    if (this.zeiten()?.length === 0 && plan) {
      if (ganztags(plan)) return 'An diesem Tag sind keine Termine möglich';
      const { berater } = this.form.getRawValue();
      if (berater && !anwesende(plan).includes(berater)) {
        return 'Diese Person ist an dem Tag nicht da';
      }
      return 'An diesem Tag ist keine passende Zeit mehr frei';
    }
    if (von.value) return null;
    if (this.zeitVerfallen()) return 'Die gewählte Zeit ist nicht frei. Bitte eine andere wählen';
    return von.touched ? 'Bitte eine Zeit wählen' : null;
  }

  // ---------- Person ----------

  protected waehle(m: Member): void {
    this.mitglied.set(memberKey(m));
    this.form.patchValue({ name: memberName(m), telefon: '' });
  }

  protected loeseMitglied(): void {
    this.mitglied.set(null);
    this.form.controls.name.reset('');
  }

  protected oeffneMitglied(): void {
    this.ref.close();
    this.router.navigate(['/mitglieder', this.mitglied()]);
  }

  // ---------- Abschluss ----------

  protected absagen(): void {
    this.ref.close('absagen');
  }

  protected speichern(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    const werte = this.form.getRawValue();
    const neu: NeuerTermin = {
      ...werte,
      name: werte.name.trim(),
      telefon: werte.telefon.trim(),
      notiz: werte.notiz.trim(),
      datum: formatDatum(parseDatum(werte.datum)!),
      mitglied: this.mitglied(),
    };
    const anfrage = this.termin
      ? this.termine.update(this.termin.id, neu)
      : this.termine.create(neu);
    anfrage.subscribe((termin) => {
      if (termin) {
        this.ref.close(termin);
        return;
      }
      // Jemand anderes war schneller: Dialog offen lassen und die freien Zeiten neu laden.
      this.meldung.zeige('Diese Zeit wurde gerade vergeben', 'hinweis');
      this.geladenFuer = null;
      this.form.updateValueAndValidity();
    });
  }
}
