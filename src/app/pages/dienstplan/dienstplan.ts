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
  defaultIfEmpty,
  firstValueFrom,
  forkJoin,
  map,
  of,
  switchMap,
  tap,
  timeout,
} from 'rxjs';
import { sortierwert } from '../../core/datum';
import { heute } from '../../core/heute';
import { Berater, Dienst, Sperre, Tagesplan, Termin } from '../../core/models';
import { DienstplanService, MemberService, TerminService } from '../../core/services';
import {
  ganztags,
  mitAnwesenden,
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
import { DIALOG } from '../../shared/dialoge';
import { DruckService } from '../../shared/druck.service';
import { Ladefehler } from '../../shared/ladefehler';
import { MeldungService } from '../../shared/meldung';
import { Dienstplanblatt } from './dienstplanblatt';
import { SperreDialog, SperreDialogDaten, letzterSperrtag } from './sperre-dialog';
import { VerlassenDialog, VerlassenErgebnis } from './verlassen-dialog';

/** So lange (in ms) wartet das Speichern höchstens. Ohne Antwort käme man sonst nicht mehr von der Seite. */
const ZEITLIMIT = 15_000;

/** Derselbe Eintrag, egal in welcher Reihenfolge die Personen stehen. */
const gleich = (a: Dienst | null, b: Dienst | null): boolean =>
  a && b
    ? a.rezeptionId === b.rezeptionId &&
      a.anwesend.length === b.anwesend.length &&
      a.anwesend.every((id) => b.anwesend.includes(id))
    : a === b;

/** Was für den Tag gespeichert ist, oder null. */
const dienstVon = ({ eingetragen, anwesend, rezeptionId }: Tagesplan): Dienst | null =>
  eingetragen ? { anwesend: anwesend.map((p) => p.id), rezeptionId } : null;

/** Eine noch nicht gespeicherte Änderung an einem Tag. */
interface Aenderung {
  /** Was beim ersten Klick zu sehen war. */
  vorher: Dienst | null;
  neu: Dienst | null;
}

type Ergebnis = 'gespeichert' | 'abgelehnt' | 'ausfall';

/** Wer ist wann da, und wann gibt es keine Termine. Die gezeigte Woche steht in der Adresse. */
@Component({
  selector: 'app-dienstplan',
  imports: [
    Avatar,
    Kopfleiste,
    Ladefehler,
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
  private readonly members = inject(MemberService);

  // Aus der Adresse, z. B. /dienstplan?datum=10.12.2026
  readonly datum = input<string>();

  protected readonly icon = LucideCalendarClock;

  /** Ein Tag der gezeigten Woche. Sonntag und Montag ist geschlossen, dann gilt der Dienstag danach. */
  private readonly tag = computed(() => {
    // „Heute“ lädt neu: Blieb die Seite über Nacht offen, ist inzwischen ein anderer Tag.
    this.stand();
    return oeffnungstagAus(this.datum());
  });
  private readonly tage = computed(() => oeffnungswoche(this.tag()));
  protected readonly zeitraum = computed(() =>
    this.sprache.spanne(this.tage()[0], this.tage().at(-1)!),
  );

  // ---------- Daten ----------

  /** Wird nach jedem Speichern neu gesetzt, damit alles neu geladen wird. */
  private readonly stand = signal(0);
  private readonly abfrage = computed(() => ({ tage: this.tage(), stand: this.stand() }));
  private readonly geladen = signal<{
    plaene: Tagesplan[];
    termine: Termin[];
    aktive: Berater[];
  }>({ plaene: [], termine: [], aktive: [] });

  /** Die gezeigte Woche konnte nicht geladen werden. */
  protected readonly fehler = signal(false);

  constructor() {
    toObservable(this.abfrage)
      .pipe(
        switchMap(({ tage }) => {
          const [von, bis] = [tage[0], tage.at(-1)!];
          return forkJoin({
            plaene: this.dienstplan.list(von, bis),
            termine: this.termine.list(von, bis),
            aktive: this.members.berater(),
            // Nach einem Ausfall soll das nächste Laden wieder funktionieren.
          }).pipe(
            // Bei einem Ausfall endet das Laden ohne Wert.
            catchError(() => of(null)),
            defaultIfEmpty(null),
          );
        }),
        takeUntilDestroyed(),
      )
      .subscribe((daten) => {
        if (daten) this.geladen.set(daten);
        this.fehler.set(!daten);
      });
  }

  /**
   * Noch nicht gespeicherte Anwesenheit und Rezeption, nach Datum und über alle Wochen.
   * Sie gilt vor den geladenen Daten und enthält nur Tage, die davon abweichen.
   */
  private readonly entwurf = signal<Record<string, Aenderung>>({});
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

  /** Die Zeilen: alle Aktiven, dazu wer in der Woche eingetragen war und nicht mehr aktiv ist. */
  protected readonly zeilen = computed(() => {
    const { plaene, aktive } = this.geladen();
    return mitAnwesenden(aktive, plaene);
  });
  /** Nur diese stehen zur Auswahl. */
  protected readonly aktiveIds = computed(() => this.geladen().aktive.map((p) => p.id));

  protected readonly spalten = computed(() => {
    const { plaene, termine, aktive } = this.geladen();
    const entwurf = this.entwurf();
    return plaene.map((gespeichert) => {
      const { datum, sperren } = gespeichert;
      const geaendert = datum in entwurf;
      const plan = geaendert ? this.mitDienst(gespeichert, entwurf[datum].neu) : gespeichert;
      const { eingetragen, rezeptionId } = plan;
      const vorbei = sortierwert(datum) < sortierwert(heute());
      const amTag = termine.filter((t) => t.datum === datum);
      return {
        datum,
        /** null heißt noch nicht eingetragen. */
        anwesend: eingetragen ? plan.anwesend : null,
        da: eingetragen ? plan.anwesend.map((p) => p.id) : [],
        /** Wie viele da sein können. */
        gesamt: mitAnwesenden(aktive, [plan]).length,
        rezeptionId,
        geaendert,
        vorbei,
        titel: this.sprache.tagKurz(datum),
        name: this.sprache.tagLang(datum),
        istHeute: datum === heute(),
        zu: ganztags(plan),
        teilweise: sperren.filter((s) => s.zeit),
        unpassend: vorbei ? 0 : unpassende(amTag, plan).length,
      };
    });
  });

  /** Der Tag, so wie er mit diesem Eintrag aussähe. */
  private mitDienst(plan: Tagesplan, dienst: Dienst | null): Tagesplan {
    if (!dienst) {
      return { ...plan, eingetragen: false, anwesend: this.geladen().aktive, rezeptionId: '' };
    }
    const anwesend = this.zeilen().filter((p) => dienst.anwesend.includes(p.id));
    return { ...plan, eingetragen: true, anwesend, rezeptionId: dienst.rezeptionId };
  }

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
  protected zuHeute(): void {
    this.neuLaden();
    this.zeige(null);
  }

  private zeige(datum: string | null): void {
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
      { zeitraum: this.zeitraum(), tage: this.spalten(), personen: this.zeilen() },
      `${this.sprache.t('Dienstplan')} ${tage[0]} – ${tage.at(-1)}`,
    );
  }

  // ---------- Anwesenheit und Rezeption ----------

  /** Die Rezeption bleibt, solange die Person da ist. */
  protected setze(
    datum: string,
    anwesend: string[] | null,
    rezeptionId = this.dienst(datum)?.rezeptionId ?? '',
  ): void {
    const neu = anwesend && {
      anwesend,
      rezeptionId: anwesend.includes(rezeptionId) ? rezeptionId : '',
    };
    const vorher = this.vorher(datum);
    this.entwurf.update(({ [datum]: _, ...andere }) =>
      gleich(neu, vorher) ? andere : { ...andere, [datum]: { vorher, neu } },
    );
  }

  /** Was beim ersten Klick zu sehen war. Gab es noch keinen, das Geladene. */
  private vorher(datum: string): Dienst | null {
    const aenderung = this.entwurf()[datum];
    return aenderung
      ? aenderung.vorher
      : dienstVon(this.geladen().plaene.find((p) => p.datum === datum)!);
  }

  /** Was gerade für den Tag gilt, mit den noch nicht gespeicherten Änderungen. */
  private dienst(datum: string): Dienst | null {
    const aenderung = this.entwurf()[datum];
    return aenderung ? aenderung.neu : this.vorher(datum);
  }

  /** Beim ersten Klick an einem Tag entsteht der Plan mit genau dieser Person. */
  protected schalteUm(datum: string, id: string): void {
    const dienst = this.dienst(datum);
    const da = dienst?.anwesend ?? [];
    // Wer nur versehentlich abgewählt wurde, sitzt danach wieder an der Rezeption.
    const bisher = this.vorher(datum)?.rezeptionId;
    this.setze(
      datum,
      da.includes(id) ? da.filter((andere) => andere !== id) : [...da, id],
      dienst?.rezeptionId || (bisher === id ? id : ''),
    );
  }

  /** Speichert alle geänderten Tage, auch die aus anderen Wochen. */
  protected speichern(): Promise<boolean> {
    const vorgang = this.speichereEntwurf();
    this.vorgang.set(vorgang);
    return vorgang;
  }

  /** Bei einem Ausfall bleibt die Änderung im Entwurf, eine abgelehnte fällt weg. */
  private async speichereEntwurf(): Promise<boolean> {
    this.fehlgeschlagen.set(false);
    const entwurf = Object.entries(this.entwurf());
    const ergebnisse = await Promise.all(
      entwurf.map(([datum, aenderung]) => firstValueFrom(this.speichereTag(datum, aenderung))),
    );
    const mit = (ergebnis: Ergebnis) => entwurf.filter((_, i) => ergebnisse[i] === ergebnis);
    const gespeichert = Object.fromEntries(mit('gespeichert'));
    const abgelehnt = mit('abgelehnt').map(([datum]) => datum);
    const offen = mit('ausfall');

    this.geladen.update((daten) => ({
      ...daten,
      plaene: daten.plaene.map((p) =>
        p.datum in gespeichert ? this.mitDienst(p, gespeichert[p.datum].neu) : p,
      ),
    }));
    this.entwurf.set(Object.fromEntries(offen));
    this.vorgang.set(null);
    this.neuLaden();
    if (offen.length) this.fehlgeschlagen.set(true);
    if (abgelehnt.length) {
      const werte = { datum: abgelehnt.join(', ') };
      this.meldung.zeige({ satz: 'tagGeaendert', werte }, 'hinweis');
    }
    const alles = !offen.length && !abgelehnt.length;
    if (alles) this.meldung.zeige('Dienstplan gespeichert');
    return alles;
  }

  /** Bei einem Ausfall zählt, was wirklich gespeichert ist: Vielleicht fehlt nur die Antwort. */
  private speichereTag(datum: string, { vorher, neu }: Aenderung): Observable<Ergebnis> {
    const nachsehen = this.dienstplan.list(datum, datum, true).pipe(
      timeout(ZEITLIMIT),
      map(([plan]): Ergebnis => (gleich(dienstVon(plan), neu) ? 'gespeichert' : 'ausfall')),
      defaultIfEmpty<Ergebnis, Ergebnis>('ausfall'),
      catchError(() => of<Ergebnis>('ausfall')),
    );
    return this.dienstplan.setzeDienst(datum, vorher, neu).pipe(
      timeout(ZEITLIMIT),
      map((ja): Ergebnis => (ja ? 'gespeichert' : 'abgelehnt')),
      // Endet das Speichern ohne Wert, ist es fehlgeschlagen.
      defaultIfEmpty(null),
      catchError(() => of(null)),
      switchMap((ergebnis) => (ergebnis ? of(ergebnis) : nachsehen)),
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
    const data: SperreDialogDaten = {
      sperre,
      tag: vorbei ? heute() : this.tag(),
      speichern: (werte) =>
        this.danach(
          sperre
            ? this.dienstplan.sperreAendern(sperre, werte)
            : this.dienstplan.sperreAnlegen(werte),
          'Sperre gespeichert',
        ),
      loeschen: () => this.danach(this.dienstplan.sperreLoeschen(sperre!.id), 'Sperre gelöscht'),
    };
    this.dialog
      .open(SperreDialog, {
        ...DIALOG,
        data,
        ariaLabel: this.sprache.t(sperre ? 'Sperre bearbeiten' : 'Sperre anlegen'),
      })
      // Auch nach „Abbrechen“ neu laden: Wurde etwas abgelehnt, steht danach der neue Stand da.
      .closed.subscribe(() => this.neuLaden());
  }

  /** Meldet, sobald das Speichern gelungen ist. */
  private danach(anfrage: Observable<unknown>, text: Text): Observable<unknown> {
    return anfrage.pipe(tap(() => this.meldung.zeige(text)));
  }
}
