import { Component, OnDestroy, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { DIALOG_DATA, Dialog, DialogRef } from '@angular/cdk/dialog';
import { NonNullableFormBuilder, ReactiveFormsModule, ValidatorFn } from '@angular/forms';
import { Router } from '@angular/router';
import { LucideCalendarX, LucideUser, LucideX } from '@lucide/angular';
import {
  Observable,
  defaultIfEmpty,
  defer,
  filter,
  forkJoin,
  map,
  of,
  startWith,
  switchMap,
  tap,
} from 'rxjs';
import { formatDatum, parseDatum, sortierwert } from '../../core/datum';
import { heute } from '../../core/heute';
import {
  Berater,
  Leistung,
  Member,
  NeuerTermin,
  Tagesplan,
  Termin,
  memberKey,
  memberName,
  memberNr,
} from '../../core/models';
import { AuthService, MemberService, TerminService, DienstplanService } from '../../core/services';
import { einfach } from '../../core/suche';
import {
  DAUERN,
  endeVon,
  freieZeiten,
  ganztags,
  inOeffnungszeit,
  letzterTermintag,
  ueberschneidenSich,
} from '../../core/termine';
import { SatzPipe, TPipe } from '../../i18n/pipes';
import { SpracheService } from '../../i18n/sprache.service';
import { DIALOG, DialogRahmen, Rueckfrage, RueckfrageDialog } from '../../shared/dialoge';
import { MeldungService } from '../../shared/meldung';
import { datumGueltig, fehler, pflicht } from '../../shared/pruefungen';
import { speicherer } from '../../shared/speicherer';
import { Textfeld } from '../../shared/textfeld';
import { TerminEntwurf, fuelleAus, passtZu } from './termin-entwurf';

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

/** Bei Mitgliedern zählen Name und Telefon nicht, die setzt der Server. */
function istDerselbe(t: Termin, neu: NeuerTermin): boolean {
  const felder: (keyof NeuerTermin)[] = [
    'datum',
    'von',
    'dauer',
    'leistungId',
    'beraterId',
    'mitgliedNr',
    'notiz',
  ];
  if (!neu.mitgliedNr) felder.push('name', 'telefon');
  return felder.every((feld) => t[feld] === neu[feld]);
}

/** Zwei Mitglieder können gleich heißen. Der Name zählt nur, wenn eine Nummer fehlt. */
const istDieselbePerson = (t: Termin, neu: NeuerTermin): boolean =>
  t.mitgliedNr && neu.mitgliedNr
    ? t.mitgliedNr === neu.mitgliedNr
    : einfach(t.name.trim()) === einfach(neu.name);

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
export class TerminDialog implements OnDestroy {
  private readonly ref = inject<DialogRef<TerminDialogErgebnis>>(DialogRef);
  private readonly router = inject(Router);
  private readonly members = inject(MemberService);
  private readonly termine = inject(TerminService);
  private readonly dienstplan = inject(DienstplanService);
  private readonly meldung = inject(MeldungService);
  private readonly dialog = inject(Dialog);
  private readonly sprache = inject(SpracheService);
  private readonly daten = inject<TerminDialogDaten>(DIALOG_DATA);

  protected readonly termin = this.daten.termin;

  private readonly sitzung = inject(AuthService).sitzung;
  /** Wer diese Eingaben macht. */
  private readonly person = this.sitzung()?.id;
  private readonly entwurf = inject(TerminEntwurf);
  /** Was beim letzten Mal ungespeichert blieb, falls es hierher gehört. */
  private eigener = passtZu(this.entwurf.wert, this.person, this.daten) ? this.entwurf.wert : null;
  protected readonly wiederDa = signal(!!this.eigener);
  /** Gespeichert oder abgebrochen: Dann bleibt nichts liegen. */
  private erledigt = false;

  private readonly anfang: Partial<NeuerTermin> = this.termin ?? this.daten.vorgabe ?? {};
  private readonly start: Partial<NeuerTermin> = this.eigener
    ? fuelleAus(this.eigener, this.daten.vorgabe)
    : this.anfang;

  /** Ausgeblendete Leistungen bleiben nur bei dem Termin wählbar, der sie schon hat. */
  protected readonly leistungen = this.daten.leistungen.filter(
    (l) => l.aktiv || l.id === this.termin?.leistungId,
  );
  protected readonly dauern = DAUERN;
  protected readonly nr = memberNr;
  protected readonly mitgliedName = memberName;

  /** Das gewählte Mitglied, oder "" bei einer Person ohne Mitgliedschaft. */
  protected readonly mitglied = signal(this.start.mitgliedNr ?? '');

  /** Alle Felder des Formulars, was fehlt, bekommt seinen üblichen Wert. */
  private werte(start: Partial<NeuerTermin>) {
    const leistung = this.leistungen.find((l) => l.id === start.leistungId) ?? this.leistungen[0];
    return {
      name: start.name ?? '',
      telefon: start.telefon ?? '',
      leistungId: leistung?.id ?? '',
      beraterId: start.beraterId ?? '',
      datum: start.datum ?? heute(),
      dauer: start.dauer ?? leistung?.dauer ?? DAUERN[0],
      von: start.von ?? '',
      notiz: start.notiz ?? '',
    };
  }

  /** Ein alter Termin darf sein Datum behalten, ein neues liegt ab heute und höchstens 1 Jahr voraus. */
  private readonly datumMoeglich: ValidatorFn = (control) => {
    const tag = parseDatum(control.value);
    if (!tag) return datumGueltig(control);
    const datum = formatDatum(tag);
    if (datum === this.termin?.datum) return null;
    if (sortierwert(datum) < sortierwert(heute()))
      return fehler({ satz: 'nichtVor', werte: { datum: heute() } });
    return sortierwert(datum) > sortierwert(letzterTermintag())
      ? fehler({ satz: 'nichtNach', werte: { datum: letzterTermintag() } })
      : null;
  };

  private readonly fb = inject(NonNullableFormBuilder);
  private readonly startwerte = this.werte(this.start);
  protected readonly form = this.fb.group({
    ...this.startwerte,
    name: [this.startwerte.name, pflicht],
    datum: [this.startwerte.datum, this.datumMoeglich],
    von: [this.startwerte.von, pflicht],
  });

  /** Die Person, die der Termin schon hat. */
  private readonly bisher: Berater[] = this.termin?.beraterId
    ? [{ id: this.termin.beraterId, name: this.termin.berater }]
    : [];
  /** Eine inzwischen inaktive Person bleibt bei ihrem Termin wählbar. */
  protected readonly personen = toSignal(
    this.members
      .berater()
      .pipe(
        map((alle) => [
          ...alle,
          ...this.bisher.filter((p) => !alle.some((andere) => andere.id === p.id)),
        ]),
      ),
    // Bis die Liste da ist, steht schon die gewählte Person darin.
    { initialValue: this.bisher },
  );

  /** Freie Anfangszeiten für Person, Tag und Dauer, oder null, solange kein gültiger Tag da ist. */
  protected readonly zeiten = signal<string[] | null>(null);
  /** Dieselben Zeiten für die Auswahl: zuerst in der Öffnungszeit, dann außerhalb. */
  protected readonly zeitgruppen = signal<{ titel: string; zeiten: string[] }[]>([]);
  /** Der Dienstplan des gewählten Tages, für passende Fehlertexte. */
  private readonly plan = signal<Tagesplan | null>(null);
  /** Die zuletzt gewünschte Zeit. Sie kommt zurück, sobald sie wieder passt, z. B. nach kürzerer Dauer. */
  private wunschzeit = this.start.von ?? '';
  /** Für welchen Wunsch die Zeiten zuletzt geladen wurden, siehe zeitwunsch(). null nach einem Ausfall. */
  private geladenFuer: string | null = null;
  /** Die gewählte Zeit passt nach einer Änderung nicht mehr. */
  protected readonly zeitVerfallen = signal(false);

  private readonly einmal = speicherer();
  /** Beim letzten Anlegen kam keine Antwort. Vielleicht ist der Termin trotzdem gespeichert. */
  private ohneAntwort = this.eigener?.ohneAntwort ?? false;

  protected readonly treffer = toSignal(
    this.form.controls.name.valueChanges.pipe(
      switchMap((text) =>
        this.mitglied() || text.trim().length < 2 ? of([]) : this.members.search(text),
      ),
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

  /** Ein Klick daneben, Esc oder ein Seitenwechsel wirft nichts weg. Nach dem Abmelden bleibt nichts. */
  ngOnDestroy(): void {
    const eingegeben = this.form.dirty || this.wiederDa();
    if (this.erledigt || !eingegeben || !this.person || this.person !== this.sitzung()?.id) return;
    this.eigener = {
      von: this.person,
      termin: this.termin,
      vorgabe: this.daten.vorgabe ?? {},
      eingaben: {
        ...this.form.getRawValue(),
        // Das Feld ist leer, solange die freien Zeiten laden.
        von: this.wunschzeit,
        mitgliedNr: this.mitglied(),
      },
      ohneAntwort: this.ohneAntwort,
    };
    this.entwurf.wert = this.eigener;
  }

  /** Löscht nur den eigenen Entwurf, nicht den eines anderen Termins. */
  protected vergiss(): void {
    this.erledigt = true;
    if (this.eigener && this.entwurf.wert === this.eigener) this.entwurf.wert = null;
  }

  /** Zurück zu dem, was ohne die alten Eingaben hier stünde. */
  protected leere(): void {
    this.vergiss();
    this.erledigt = false;
    this.wiederDa.set(false);
    this.mitglied.set(this.anfang.mitgliedNr ?? '');
    this.form.reset(this.werte(this.anfang));
  }

  /** Wovon die freien Zeiten abhängen, als vergleichbarer Text. */
  private zeitwunsch(): string {
    const { beraterId, datum, dauer } = this.form.getRawValue();
    return [beraterId, datum, dauer].join('|');
  }

  private ladeZeiten(): Observable<string[] | null> {
    this.geladenFuer = this.zeitwunsch();
    const { beraterId, datum, dauer } = this.form.getRawValue();
    const tag = parseDatum(datum);
    if (!tag || this.form.controls.datum.invalid) return of(null);
    const tagText = formatDatum(tag);
    // Seine eigene Zeit behält der Termin auch dann, wenn sich der Dienstplan geändert hat.
    const alt = this.termin;
    const eigene =
      alt?.datum === tagText && alt.dauer === dauer && alt.beraterId === beraterId ? [alt.von] : [];
    return forkJoin([
      this.termine.list(tagText, tagText),
      this.dienstplan.list(tagText, tagText),
    ]).pipe(
      map(([termine, [plan]]) => {
        this.plan.set(plan);
        const andere = termine.filter((t) => t.id !== this.termin?.id);
        const zeiten = freieZeiten({ beraterId, dauer }, andere, plan);
        return [...new Set([...zeiten, ...eigene])].sort();
      }),
      defaultIfEmpty(null),
      map((zeiten) => {
        if (zeiten) return zeiten;
        // Ausfall: Die nächste Änderung oder „Speichern“ lädt noch einmal.
        this.geladenFuer = null;
        this.plan.set(null);
        return eigene.length ? eigene : null;
      }),
    );
  }

  private setzeZeiten(zeiten: string[] | null): void {
    const { von } = this.form.controls;
    this.zeiten.set(zeiten);
    this.zeitgruppen.set(this.gruppiere(zeiten ?? []));
    // Ohne Zeiten zur Auswahl ist auch nichts gewählt. Die Wunschzeit kommt später zurück.
    if (!zeiten) return von.setValue('', { emitEvent: false });
    if (!this.wunschzeit) return;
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

  /** Die Zeit ist erlaubt, aber eine Ausnahme. */
  protected get zeitHinweis(): string | null {
    const { value } = this.form.controls.von;
    if (value && this.personFehlt) return this.personFehlt;
    return this.zeitgruppen().some((g) => g.titel === AUSSERHALB && g.zeiten.includes(value))
      ? 'Außerhalb der Öffnungszeiten, nur durch Mitarbeiter:innen möglich'
      : null;
  }

  /** Warum die gewählte Person an dem Tag nicht berät. */
  private get personFehlt(): string | null {
    const { beraterId } = this.form.getRawValue();
    const plan = this.plan();
    if (!beraterId || !plan) return null;
    if (!plan.anwesend.some((p) => p.id === beraterId))
      return 'Diese Person ist an dem Tag nicht da';
    if (beraterId === plan.rezeptionId) return 'Diese Person ist an dem Tag an der Rezeption';
    return null;
  }

  protected get zeitFehler(): string | null {
    const { von } = this.form.controls;
    const plan = this.plan();
    if (this.zeiten()?.length === 0 && plan) {
      if (ganztags(plan)) return 'An diesem Tag sind keine Termine möglich';
      return this.personFehlt ?? 'An diesem Tag ist keine passende Zeit mehr frei';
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

  /** Wie „2019 200716“: Zwei Mitglieder können gleich heißen. */
  protected get mitgliedNummer(): string {
    return this.mitglied().replace('-', ' ');
  }

  protected loeseMitglied(): void {
    this.mitglied.set('');
    this.form.controls.name.reset('');
    this.form.markAsDirty();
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
    // Nach einem Ausfall fehlen die Zeiten noch.
    if (this.geladenFuer === null) this.form.updateValueAndValidity();
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    const werte = this.form.getRawValue();
    const neu: NeuerTermin = {
      ...werte,
      name: werte.name.trim(),
      telefon: werte.telefon.trim(),
      notiz: werte.notiz.trim(),
      datum: formatDatum(parseDatum(werte.datum)!),
      mitgliedNr: this.mitglied(),
    };
    this.einmal(
      () =>
        (this.termin ? this.termine.update(this.termin, neu) : this.legeAn(neu)).pipe(
          filter((termin): termin is Termin => this.gespeichert(termin)),
        ),
      (termin) => {
        // Auch wenn das Fenster beim Speichern schon zu war.
        this.vergiss();
        this.ref.close(termin);
      },
    );
  }

  /**
   * Zuerst nachsehen: Kam beim letzten Mal keine Antwort, ist der Termin vielleicht schon da. Hat
   * die Person zu dieser Zeit schon einen anderen, wird nachgefragt.
   */
  private legeAn(neu: NeuerTermin): Observable<Termin | null> {
    const anlegen = defer(() => {
      this.ohneAntwort = true;
      return this.termine.create(neu).pipe(tap(() => (this.ohneAntwort = false)));
    });
    return this.termine.list(neu.datum, neu.datum).pipe(
      switchMap((termine) => {
        const schonDa = this.ohneAntwort && termine.find((t) => istDerselbe(t, neu));
        if (schonDa) return of(schonDa);
        const anderer = termine.find(
          (t) => istDieselbePerson(t, neu) && ueberschneidenSich(t, neu),
        );
        return anderer ? this.frage(anderer).pipe(switchMap(() => anlegen)) : anlegen;
      }),
    );
  }

  /** Liefert nur dann etwas, wenn trotzdem angelegt werden soll. */
  private frage(t: Termin): Observable<true> {
    const frage: Rueckfrage = {
      titel: 'Termin schon vorhanden',
      text: {
        satz: 'terminDoppelt',
        werte: { name: t.name, datum: t.datum, von: t.von, bis: endeVon(t) },
      },
      knopf: 'Trotzdem anlegen',
    };
    return this.dialog
      .open<boolean>(RueckfrageDialog, {
        ...DIALOG,
        data: frage,
        ariaLabel: this.sprache.t(frage.titel),
      })
      .closed.pipe(filter((ja) => ja === true));
  }

  /**
   * Ohne Termin war jemand anderes schneller: Der Dialog bleibt offen und lädt die freien Zeiten neu.
   * Liefert, ob gespeichert wurde.
   */
  private gespeichert(termin: Termin | null): boolean {
    if (termin) return true;
    this.meldung.zeige('Diese Zeit wurde gerade vergeben', 'hinweis');
    this.geladenFuer = null;
    this.form.updateValueAndValidity();
    return false;
  }
}
