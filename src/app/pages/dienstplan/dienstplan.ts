import { Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { Dialog } from '@angular/cdk/dialog';
import { Router, RouterLink } from '@angular/router';
import {
  LucideCalendarClock,
  LucideCheck,
  LucideChevronLeft,
  LucideChevronRight,
  LucideCircleAlert,
  LucideFileDown,
  LucidePencil,
  LucidePlus,
} from '@lucide/angular';
import {
  EMPTY,
  Observable,
  catchError,
  firstValueFrom,
  forkJoin,
  map,
  of,
  switchMap,
  timeout,
} from 'rxjs';
import { sortierwert } from '../../core/datum';
import { heute } from '../../core/heute';
import { BERATER, Sperre, Tagesplan, Termin } from '../../core/models';
import { DienstplanService, TerminService } from '../../core/services';
import {
  ganztags,
  oeffnungstagAus,
  oeffnungswoche,
  plusTage,
  unpassende,
} from '../../core/termine';
import { SatzPipe, TPipe } from '../../i18n/pipes';
import { SpracheService, Text } from '../../i18n/sprache.service';
import { Kopfleiste } from '../../layout/kopfleiste';
import { MenueZustand } from '../../layout/menue-zustand';
import { Avatar } from '../../shared/avatar';
import { DIALOG, Rueckfrage, RueckfrageDialog } from '../../shared/dialoge';
import { DruckService } from '../../shared/druck.service';
import { MeldungService } from '../../shared/meldung';
import { Dienstplanblatt } from './dienstplanblatt';
import {
  SperreDialog,
  SperreDialogDaten,
  SperreDialogErgebnis,
  letzterSperrtag,
} from './sperre-dialog';
import { VerlassenDialog, VerlassenErgebnis } from './verlassen-dialog';

/** So lange (in ms) wartet das Speichern höchstens. Ohne Antwort käme man sonst nicht mehr von der Seite. */
const ZEITLIMIT = 15_000;

/** Derselbe Eintrag, egal in welcher Reihenfolge die Personen stehen. */
const gleich = (a: string[] | null, b: string[] | null): boolean =>
  a && b ? BERATER.every((person) => a.includes(person) === b.includes(person)) : a === b;

/** Wer ist wann da, und wann gibt es keine Termine. Die gezeigte Woche steht in der Adresse. */
@Component({
  selector: 'app-dienstplan',
  imports: [
    Avatar,
    Kopfleiste,
    RouterLink,
    SatzPipe,
    TPipe,
    LucideCheck,
    LucideChevronLeft,
    LucideChevronRight,
    LucideCircleAlert,
    LucideFileDown,
    LucidePencil,
    LucidePlus,
  ],
  templateUrl: './dienstplan.html',
  styleUrls: ['./dienstplan.css', './speicherleiste.css'],
  host: { '(window:beforeunload)': 'vorDemSchliessen($event)' },
})
export class Dienstplan {
  private readonly router = inject(Router);
  private readonly dialog = inject(Dialog);
  private readonly menue = inject(MenueZustand);
  private readonly sprache = inject(SpracheService);
  private readonly meldung = inject(MeldungService);
  private readonly druck = inject(DruckService);
  private readonly dienstplan = inject(DienstplanService);
  private readonly termine = inject(TerminService);

  // Aus der Adresse, z. B. /dienstplan?datum=10.12.2026
  readonly datum = input<string>();

  protected readonly icon = LucideCalendarClock;
  protected readonly alleBerater = BERATER;

  /** Ein Tag der gezeigten Woche. Sonntag und Montag ist geschlossen, dann gilt der Dienstag danach. */
  private readonly tag = computed(() => oeffnungstagAus(this.datum()));
  private readonly tage = computed(() => oeffnungswoche(this.tag()));
  protected readonly zeitraum = computed(() =>
    this.sprache.spanne(this.tage()[0], this.tage().at(-1)!),
  );

  // ---------- Daten ----------

  /** Wird nach jedem Speichern neu gesetzt, damit alles neu geladen wird. */
  private readonly stand = signal(0);
  private readonly abfrage = computed(() => ({ tage: this.tage(), stand: this.stand() }));
  private readonly geladen = signal<{ plaene: Tagesplan[]; termine: Termin[] }>({
    plaene: [],
    termine: [],
  });

  constructor() {
    toObservable(this.abfrage)
      .pipe(
        switchMap(({ tage }) => {
          const [von, bis] = [tage[0], tage.at(-1)!];
          return forkJoin({
            plaene: this.dienstplan.list(von, bis),
            termine: this.termine.list(von, bis),
            // Nach einem Ausfall soll das nächste Laden wieder funktionieren.
          }).pipe(catchError(() => EMPTY));
        }),
        takeUntilDestroyed(),
      )
      .subscribe((daten) => this.geladen.set(daten));
  }

  /**
   * Noch nicht gespeicherte Anwesenheit, nach Datum und über alle Wochen.
   * Sie gilt vor den geladenen Daten und enthält nur Tage, die davon abweichen.
   */
  private readonly entwurf = signal<Record<string, string[] | null>>({});
  protected readonly ungespeichert = computed(() => Object.keys(this.entwurf()).length);
  /** Das laufende Speichern. Ergibt true, wenn alles gespeichert wurde. */
  protected readonly vorgang = signal<Promise<boolean> | null>(null);
  /** Das letzte Speichern ist fehlgeschlagen. Gilt, bis sich am Entwurf etwas ändert. */
  protected readonly fehlgeschlagen = linkedSignal({
    source: this.entwurf,
    computation: () => false,
  });

  protected neuLaden(): void {
    this.stand.update((n) => n + 1);
  }

  protected readonly spalten = computed(() => {
    const { plaene, termine } = this.geladen();
    const entwurf = this.entwurf();
    return plaene.map((plan) => {
      const { datum, sperren } = plan;
      const geaendert = datum in entwurf;
      const anwesend = geaendert ? entwurf[datum] : plan.anwesend;
      const vorbei = sortierwert(datum) < sortierwert(heute());
      const amTag = termine.filter((t) => t.datum === datum);
      return {
        datum,
        anwesend,
        geaendert,
        vorbei,
        titel: this.sprache.tagKurz(datum),
        name: this.sprache.tagLang(datum),
        istHeute: datum === heute(),
        zu: ganztags(plan),
        teilweise: sperren.filter((s) => s.zeit),
        unpassend: vorbei ? 0 : unpassende(amTag, { anwesend, sperren }).length,
      };
    });
  });

  /** Beim Blättern stehen bis zum Ende des Ladens noch die Tage der vorigen Woche da. */
  protected readonly laedt = computed(() => this.spalten()[0]?.datum !== this.tage()[0]);

  /** Alle Sperren ab heute, die nächste zuerst. */
  protected readonly sperren = toSignal(
    toObservable(this.stand).pipe(
      switchMap(() =>
        this.dienstplan.list(heute(), letzterSperrtag()).pipe(catchError(() => EMPTY)),
      ),
      map((plaene) => {
        const alle = plaene.flatMap((p) => p.sperren);
        return [...new Map(alle.map((s) => [s.id, s])).values()].sort((a, b) =>
          sortierwert(a.von).localeCompare(sortierwert(b.von)),
        );
      }),
    ),
  );

  // ---------- Woche ----------

  protected blaettern(richtung: 1 | -1): void {
    this.zeige(plusTage(this.tag(), 7 * richtung));
  }

  /** null zeigt die Woche von heute. */
  protected zeige(datum: string | null): void {
    this.router.navigate(['/dienstplan'], {
      queryParams: { datum },
      replaceUrl: true,
      scroll: 'manual',
    });
  }

  // ---------- PDF ----------

  /** Öffnet den Druckdialog mit der gezeigten Woche. Dort gibt es „Als PDF speichern“. */
  protected alsPdf(): void {
    const tage = this.tage();
    this.druck.druckeBlatt(
      Dienstplanblatt,
      { zeitraum: this.zeitraum(), tage: this.spalten() },
      `${this.sprache.t('Dienstplan')} ${tage[0]} – ${tage.at(-1)}`,
    );
  }

  // ---------- Anwesenheit ----------

  protected setze(datum: string, anwesend: string[] | null): void {
    const gespeichert = this.geladen().plaene.find((p) => p.datum === datum)!.anwesend;
    this.entwurf.update(({ [datum]: _, ...andere }) =>
      gleich(anwesend, gespeichert) ? andere : { ...andere, [datum]: anwesend },
    );
  }

  /** Beim ersten Klick an einem Tag entsteht der Plan mit genau dieser Person. */
  protected schalteUm(datum: string, person: string): void {
    const da = this.spalten().find((s) => s.datum === datum)?.anwesend ?? [];
    this.setze(
      datum,
      BERATER.filter((b) => (b === person ? !da.includes(b) : da.includes(b))),
    );
  }

  /** Speichert alle geänderten Tage, auch die aus anderen Wochen. */
  protected speichern(): Promise<boolean> {
    const vorgang = this.speichereEntwurf();
    this.vorgang.set(vorgang);
    return vorgang;
  }

  /** Was nicht gespeichert werden konnte, bleibt im Entwurf. */
  private async speichereEntwurf(): Promise<boolean> {
    this.fehlgeschlagen.set(false);
    const entwurf = Object.entries(this.entwurf());
    const ergebnisse = await Promise.all(
      entwurf.map(([datum, anwesend]) => firstValueFrom(this.speichereTag(datum, anwesend))),
    );
    const gespeichert = Object.fromEntries(entwurf.filter((_, i) => ergebnisse[i]));
    const offen = entwurf.filter((_, i) => !ergebnisse[i]);

    this.geladen.update(({ plaene, termine }) => ({
      plaene: plaene.map((p) =>
        p.datum in gespeichert ? { ...p, anwesend: gespeichert[p.datum] } : p,
      ),
      termine,
    }));
    this.entwurf.set(Object.fromEntries(offen));
    this.vorgang.set(null);
    this.neuLaden();
    if (offen.length) {
      this.fehlgeschlagen.set(true);
      return false;
    }
    this.meldung.zeige('Dienstplan gespeichert');
    return true;
  }

  /** Bei einem Fehler zählt, was wirklich gespeichert ist: Vielleicht kam nur die Antwort nicht an. */
  private speichereTag(datum: string, anwesend: string[] | null): Observable<boolean> {
    return this.dienstplan.setzeAnwesend(datum, anwesend).pipe(
      timeout(ZEITLIMIT),
      map(() => true),
      catchError(() =>
        this.dienstplan.list(datum, datum).pipe(
          timeout(ZEITLIMIT),
          map(([plan]) => gleich(plan.anwesend, anwesend)),
        ),
      ),
      catchError(() => of(false)),
    );
  }

  protected zuruecknehmen(): void {
    this.entwurf.set({});
  }

  /**
   * Hinaus geht es nur mit gespeicherten oder zurückgenommenen Änderungen, siehe app.routes.ts.
   * Wird gerade gespeichert, wartet der Wechsel auf das Ergebnis.
   */
  darfVerlassen(): boolean | Promise<boolean> {
    const vorgang = this.vorgang();
    if (vorgang) return vorgang;
    if (!this.ungespeichert()) return true;
    // Ein zweiter Versuch, etwa über die Suche, wartet auf dieselbe Antwort.
    this.antwort ??= this.frageVorDemVerlassen().finally(() => (this.antwort = null));
    return this.antwort;
  }

  private antwort: Promise<boolean> | null = null;

  private async frageVorDemVerlassen(): Promise<boolean> {
    // Am Handy läge sonst das Menü über der Seite, auf der man vielleicht bleibt.
    this.menue.schliesse();
    const ergebnis = await firstValueFrom(
      this.dialog.open<VerlassenErgebnis>(VerlassenDialog, {
        ...DIALOG,
        ariaLabel: this.sprache.t('Dienstplan nicht gespeichert'),
      }).closed,
    );
    if (ergebnis === 'speichern') return this.speichern();
    if (ergebnis === 'zuruecknehmen') this.zuruecknehmen();
    return ergebnis === 'zuruecknehmen';
  }

  /** Beim Schließen oder Neuladen des Tabs fragt der Browser selbst nach. */
  protected vorDemSchliessen(e: Event): void {
    if (this.ungespeichert()) e.preventDefault();
  }

  // ---------- Sperren ----------

  protected bearbeiten(sperre: Sperre | null): void {
    const vorbei = sortierwert(this.tag()) < sortierwert(heute());
    const data: SperreDialogDaten = { sperre, tag: vorbei ? heute() : this.tag() };
    this.dialog
      .open<SperreDialogErgebnis>(SperreDialog, {
        ...DIALOG,
        data,
        ariaLabel: this.sprache.t(sperre ? 'Sperre bearbeiten' : 'Sperre anlegen'),
      })
      .closed.pipe(
        switchMap((ergebnis): Observable<Text> => {
          if (!ergebnis) return EMPTY;
          if (ergebnis === 'loeschen') return this.loeschen(sperre!);
          return (
            sperre
              ? this.dienstplan.sperreAendern(sperre.id, ergebnis)
              : this.dienstplan.sperreAnlegen(ergebnis)
          ).pipe(map(() => 'Sperre gespeichert'));
        }),
      )
      .subscribe((text) => {
        this.neuLaden();
        this.meldung.zeige(text);
      });
  }

  private loeschen(sperre: Sperre): Observable<Text> {
    return this.frage({
      titel: 'Sperre löschen?',
      text: 'In dieser Zeit sind dann wieder Termine möglich.',
      knopf: 'Sperre löschen',
    }).pipe(
      switchMap((ja) => (ja ? this.dienstplan.sperreLoeschen(sperre.id) : EMPTY)),
      map(() => 'Sperre gelöscht'),
    );
  }

  private frage(frage: Rueckfrage): Observable<boolean> {
    return this.dialog
      .open<boolean>(RueckfrageDialog, {
        ...DIALOG,
        data: frage,
        ariaLabel: this.sprache.t(frage.titel),
      })
      .closed.pipe(map((ja) => !!ja));
  }
}
