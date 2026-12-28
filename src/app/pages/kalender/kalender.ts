import { Dialog } from '@angular/cdk/dialog';
import {
  Component,
  ElementRef,
  Injectable,
  Injector,
  computed,
  effect,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import {
  LucideCalendarDays,
  LucideChevronDown,
  LucideChevronLeft,
  LucideChevronRight,
  LucideFileDown,
  LucideSearch,
} from '@lucide/angular';
import {
  EMPTY,
  Observable,
  catchError,
  concat,
  defaultIfEmpty,
  exhaustMap,
  filter,
  finalize,
  forkJoin,
  fromEvent,
  interval,
  map,
  merge,
  of,
  switchMap,
} from 'rxjs';
import { formatDatum, parseDatum, sortierwert } from '../../core/datum';
import { einfach } from '../../core/suche';
import { heute } from '../../core/heute';
import {
  Berater,
  Leistung,
  NeuerTermin,
  Tagesplan,
  Termin,
  nurImDienstplan,
} from '../../core/models';
import {
  AuthService,
  DienstplanService,
  LeistungService,
  MemberService,
  TerminService,
} from '../../core/services';
import {
  ganzeWoche,
  oeffnungstagAus,
  monatsraster,
  plusTage,
  tagAus,
  wochentageMitTermin,
} from '../../core/termine';
import { TPipe } from '../../i18n/pipes';
import { SpracheService, Text } from '../../i18n/sprache.service';
import { Kopfleiste } from '../../layout/kopfleiste';
import { DruckService } from '../../shared/druck.service';
import { Ladefehler } from '../../shared/ladefehler';
import { TermineGeaendert } from '../../shared/termine-geaendert';
import { Monat } from './monat';
import { Raster } from './raster';
import { TerminAktionen } from './termin-aktionen';
import { TerminListe } from './termin-liste';
import { Terminauszug, Terminblatt } from './terminblatt';

type Ansicht = 'tag' | 'woche' | 'monat' | 'liste';

/** Solange nichts geladen ist. */
const leer = () => ({
  termine: [] as Termin[],
  plaene: [] as Tagesplan[],
  personen: [] as Berater[],
  leistungen: [] as Leistung[],
});

type Geladen = ReturnType<typeof leer> & { tage: string[]; fehler: boolean };

/** So viele Tage zeigt die Liste auf einmal. */
const LISTENTAGE = 60;

/** So oft holt der offene Kalender, was andere geändert haben. */
const NEU_LADEN_MS = 30_000;

/** Die zuletzt über den Umschalter gewählte Ansicht, solange die Seite offen ist. Nur im Speicher. */
@Injectable({ providedIn: 'root' })
export class LetzteAnsicht {
  readonly wert = signal<Ansicht | null>(null);

  constructor() {
    const sitzung = inject(AuthService).sitzung;
    effect(() => {
      if (!sitzung()) this.wert.set(null);
    });
  }
}

/**
 * Rahmen für die vier Ansichten: lädt die Termine, blättert und öffnet die Dialoge.
 * Am Handy steht statt des Rasters eine Liste. Datum, Ansicht und Person stehen in der Adresse.
 */
@Component({
  selector: 'app-kalender',
  imports: [
    Kopfleiste,
    TPipe,
    Ladefehler,
    Monat,
    Raster,
    TerminListe,
    LucideChevronDown,
    LucideChevronLeft,
    LucideChevronRight,
    LucideFileDown,
    LucideSearch,
  ],
  templateUrl: './kalender.html',
  styleUrl: './kalender.css',
})
export class Kalender {
  private readonly router = inject(Router);
  private readonly sprache = inject(SpracheService);
  private readonly aktionen = inject(TerminAktionen);
  private readonly termineService = inject(TerminService);
  private readonly dienstplan = inject(DienstplanService);
  private readonly members = inject(MemberService);
  private readonly leistungenService = inject(LeistungService);
  private readonly druck = inject(DruckService);
  private readonly dialog = inject(Dialog);
  private readonly injector = inject(Injector);
  private readonly letzteAnsicht = inject(LetzteAnsicht);
  private readonly datumsKnopf = viewChild.required<ElementRef<HTMLElement>>('datumsKnopf');

  // Aus der Adresse, z. B. /kalender?ansicht=woche&datum=10.12.2026&berater=p1
  readonly datum = input<string>();
  readonly ansicht = input<string>();
  readonly berater = input<string>();

  protected readonly icon = LucideCalendarDays;
  protected readonly ansichten: { wert: Ansicht; text: string }[] = [
    { wert: 'tag', text: 'Tag' },
    { wert: 'woche', text: 'Woche' },
    { wert: 'monat', text: 'Monat' },
    { wert: 'liste', text: 'Liste' },
  ];

  protected readonly modus = computed((): Ansicht => {
    const gewaehlt = this.ansichten.find((a) => a.wert === this.ansicht())?.wert;
    // Ein Link mit Datum, z. B. aus der Übersicht, meint diesen Tag.
    return gewaehlt ?? (this.datum() ? null : this.letzteAnsicht.wert()) ?? 'tag';
  });
  /** Alle Personen im Dienstplan, für Filter und Raster. */
  protected readonly alleBerater = computed(() => this.geladen().personen);
  /**
   * Zeigt außer am Tag nur Termine dieser Person, in der Adresse steht ihre id. null heißt
   * „Allgemein“, also alle Termine.
   */
  protected readonly person = computed(
    () => this.alleBerater().find((b) => b.id === this.berater()) ?? null,
  );
  /** Am Tag stehen alle Personen nebeneinander, dort gilt der Filter nicht. */
  private readonly gefiltert = computed(() => (this.modus() === 'tag' ? null : this.person()));
  /** Der gewählte Tag. Auch Montag und Sonntag, denn Mitarbeiter:innen können dort Termine eintragen. */
  protected readonly tag = computed(() => {
    // „Heute“ lädt neu: Blieb die Seite über Nacht offen, ist inzwischen ein anderer Tag.
    this.stand();
    return tagAus(this.datum());
  });
  /** Alle Tage, für die Termine geladen werden. */
  private readonly tage = computed((): string[] => {
    switch (this.modus()) {
      case 'tag':
        return [this.tag()];
      case 'woche':
        return ganzeWoche(this.tag());
      case 'liste':
        return Array.from({ length: LISTENTAGE }, (_, i) => plusTage(this.tag(), i));
      case 'monat':
        return monatsraster(this.tag());
    }
  });

  /** Am Handy steht bei Tag und Woche die Liste. Aufgebaut wird immer nur eine der beiden. */
  private readonly handy = window.matchMedia('(max-width: 767px)');
  protected readonly schmal = toSignal(
    fromEvent(this.handy, 'change').pipe(map(() => this.handy.matches)),
    { initialValue: this.handy.matches },
  );

  // ---------- Daten ----------

  /** Wird nach jeder Änderung neu gesetzt, damit die Termine neu geladen werden. */
  private readonly stand = signal(0);
  private readonly abfrage = computed(() => ({ tage: this.tage(), stand: this.stand() }));
  /** Nur solange jemand hinsieht: nicht in einem verdeckten Tab und nicht hinter einem Dialog. */
  private readonly takt = merge(
    interval(NEU_LADEN_MS),
    fromEvent(document, 'visibilitychange'),
  ).pipe(filter(() => !document.hidden && !this.dialog.openDialogs.length));
  private readonly geladen = toSignal(
    toObservable(this.abfrage).pipe(
      switchMap(({ tage }) =>
        concat(
          this.lade(tage).pipe(
            // Bei einem Ausfall endet das Laden ohne Wert.
            catchError(() => of(null)),
            defaultIfEmpty(null),
            map((daten) => daten ?? { ...leer(), tage, fehler: true }),
          ),
          // Von selbst: Bei einem Ausfall bleibt stehen, was da ist.
          this.takt.pipe(exhaustMap(() => this.lade(tage, true).pipe(catchError(() => EMPTY)))),
        ),
      ),
    ),
    { initialValue: { ...leer(), tage: [] as string[], fehler: false } },
  );

  constructor() {
    inject(TermineGeaendert)
      .aenderungen.pipe(takeUntilDestroyed())
      .subscribe(() => this.neuLaden());
  }

  private lade(tage: string[], leise = false): Observable<Geladen> {
    const [von, bis] = [tage[0], tage.at(-1)!];
    return forkJoin({
      termine: this.termineService.list(von, bis, true, leise),
      plaene: this.dienstplan.list(von, bis, leise),
      personen: this.members.berater(leise).pipe(map(nurImDienstplan)),
      leistungen: this.leistungenService.list(leise),
    }).pipe(map((daten) => ({ ...daten, tage, fehler: false })));
  }

  protected readonly fehler = computed(() => this.geladen().fehler);
  /** Beim Blättern sind kurz noch die Termine des alten Zeitraums da. */
  protected readonly laedt = computed(() => this.geladen().tage !== this.tage());
  /**
   * Die Tage auf dem Bildschirm. In der Woche fehlen Montag und Sonntag, solange dort niemand einen
   * Termin hat. Das hängt nicht vom Filter ab, sonst sprängen die Spalten beim Wechsel der Person.
   * Beim Blättern bleibt die alte Woche stehen, bis die neue mit ihren Terminen geladen ist.
   */
  protected readonly gezeigteTage = computed(() => {
    if (this.modus() !== 'woche') return this.tage();
    const { tage, termine } = this.geladen();
    const woche = tage.length === 7 ? tage : this.tage();
    return wochentageMitTermin(woche, termine);
  });

  protected readonly zeitraum = computed(() => {
    const tage = this.gezeigteTage();
    if (this.modus() === 'tag') return this.sprache.tagLang(this.tag());
    if (this.modus() === 'monat') return this.sprache.monatJahr(this.tag());
    // Zwei Monate ausgeschrieben wären zu lang für die Zeile.
    if (this.modus() === 'liste') return `${tage[0]} – ${tage.at(-1)}`;
    return this.sprache.spanne(tage[0], tage.at(-1)!);
  });

  protected readonly plaene = computed(() => this.geladen().plaene);
  protected readonly leistungen = computed(() => this.geladen().leistungen);

  /** Der gesuchte Name in der Liste, auch ohne Mitgliedschaft. Steht nie in der Adresse. */
  protected readonly suche = signal('');
  protected readonly gesucht = computed(() =>
    this.modus() === 'liste' ? this.suche().trim() : '',
  );

  /** Mit abgesagten Terminen, für die Liste. */
  protected readonly alleTermine = computed(() => {
    const person = this.gefiltert();
    const woerter = einfach(this.gesucht()).split(/\s+/);
    return this.geladen().termine.filter(
      (t) =>
        (!person || t.beraterId === person.id) &&
        woerter.every((wort) => einfach(t.name).includes(wort)),
    );
  });
  protected readonly geplante = computed(() =>
    this.alleTermine().filter((t) => t.status === 'Geplant'),
  );

  protected readonly anzahl = computed((): Text => {
    const monat = this.tag().slice(3);
    const n = this.geplante().filter(
      (t) => this.modus() !== 'monat' || t.datum.endsWith(monat),
    ).length;
    return { satz: n === 1 ? 'anzahlTermineEins' : 'anzahlTermine', werte: { n } };
  });

  // ---------- PDF ----------

  /** Öffnet den Druckdialog mit genau dem, was gerade gewählt ist. Dort gibt es „Als PDF speichern“. */
  protected alsPdf(): void {
    const imMonat = this.modus() === 'monat';
    const monat = this.tag().slice(3);
    const tage = this.gezeigteTage().filter((datum) => !imMonat || datum.endsWith(monat));
    const person = this.gefiltert()?.name ?? null;
    const auszug: Terminauszug = {
      zeitraum: this.zeitraum(),
      person,
      name: this.gesucht(),
      tage,
      nurBelegte: imMonat || this.modus() === 'liste',
      termine: this.geplante().filter((t) => tage.includes(t.datum)),
      plaene: this.plaene(),
      leistungen: this.leistungen(),
    };
    const von = tage[0];
    const bis = tage.at(-1)!;
    const titel = [this.sprache.t('Termine'), von === bis ? von : `${von} – ${bis}`, person];
    this.druck.druckeBlatt(Terminblatt, { auszug }, titel.filter(Boolean).join(' '));
  }

  // ---------- Bewegen ----------

  protected blaettern(richtung: 1 | -1): void {
    // Mit der Ansicht: Ein Datum allein meint in der Adresse den Tag.
    this.zeige({ datum: this.ziel(richtung), ansicht: this.modus() });
  }

  private ziel(richtung: 1 | -1): string {
    const tag = this.tag();
    switch (this.modus()) {
      case 'tag':
        return plusTage(tag, richtung);
      case 'woche':
        return plusTage(tag, 7 * richtung);
      case 'liste':
        return plusTage(tag, LISTENTAGE * richtung);
      case 'monat': {
        const d = parseDatum(tag)!;
        return formatDatum(new Date(d.getFullYear(), d.getMonth() + richtung, 1));
      }
    }
  }

  protected zuHeute(): void {
    this.neuLaden();
    // Mit der Ansicht, denn ohne Datum gälte sonst wieder die gemerkte.
    this.zeige({ datum: null, ansicht: this.modus() });
  }

  protected waehleAnsicht(ansicht: Ansicht): void {
    this.letzteAnsicht.wert.set(ansicht);
    this.zeige({ ansicht });
  }

  /** Solange der kleine Kalender lädt oder offen ist. */
  private waehltDatum = false;

  /** Der kleine Kalender an der Überschrift. Er wird erst jetzt geladen. */
  protected async waehleDatum(): Promise<void> {
    if (this.waehltDatum) return;
    this.waehltDatum = true;
    try {
      const { waehleTag } = await import('../../shared/monatskalender');
      const knopf = this.datumsKnopf().nativeElement;
      const label = this.sprache.t('Datum wählen');
      const datum = await waehleTag(this.injector, knopf, label, this.tag(), { links: true });
      if (datum) this.zeige({ datum, ansicht: this.modus() });
    } finally {
      this.waehltDatum = false;
    }
  }

  protected zeige(
    werte: { datum?: string | null; ansicht?: Ansicht; berater?: string | null },
    ersetzt = true,
  ): void {
    this.router.navigate(['/kalender'], {
      queryParams: werte,
      queryParamsHandling: 'merge',
      replaceUrl: ersetzt,
      scroll: 'manual',
    });
  }

  /** Mit „Zurück“ im Browser kommt man von hier wieder zum Monat oder zur Woche. */
  protected oeffneTag(datum: string): void {
    this.zeige({ datum, ansicht: 'tag' }, false);
  }

  // ---------- Termine ----------

  /** Neue Termine stehen zuerst auf dem gezeigten Tag und bei der gewählten Person. */
  protected readonly terminVorgabe = computed((): Partial<NeuerTermin> => {
    const vorbei = sortierwert(this.tag()) < sortierwert(heute());
    const tag = vorbei ? heute() : this.tag();
    // Nur wer den Tag selbst vor sich hat, meint auch einen Montag oder Sonntag.
    const datum = this.modus() === 'tag' ? tag : oeffnungstagAus(tag);
    return { datum, beraterId: this.gefiltert()?.id ?? '' };
  });

  protected anlegen(vorgabe: Partial<NeuerTermin>): void {
    const { datum, beraterId } = this.terminVorgabe();
    this.aktionen
      .anlegen({ datum, ...vorgabe, beraterId: vorgabe.beraterId || beraterId })
      .pipe(finalize(() => this.neuLaden()))
      .subscribe();
  }

  protected bearbeiten(termin: Termin): void {
    // Auch nach „Abbrechen“ neu laden: Wurde etwas abgelehnt, steht danach der neue Stand da.
    this.aktionen
      .bearbeiten(termin)
      .pipe(finalize(() => this.neuLaden()))
      .subscribe(({ status }) => {
        // Den Termin, von dem das Fenster kam, gibt es gleich nicht mehr.
        if (status === 'Abgesagt') this.datumsKnopf().nativeElement.focus({ preventScroll: true });
      });
  }

  protected neuLaden(): void {
    this.stand.update((n) => n + 1);
  }
}
