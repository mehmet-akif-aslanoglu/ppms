import { NgTemplateOutlet } from '@angular/common';
import {
  Component,
  ElementRef,
  Injector,
  computed,
  effect,
  inject,
  viewChild,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { LucideChevronRight, LucideStickyNote } from '@lucide/angular';
import {
  BehaviorSubject,
  catchError,
  defaultIfEmpty,
  finalize,
  forkJoin,
  interval,
  map,
  merge,
  of,
  scan,
  switchMap,
} from 'rxjs';
import { heute, jetzt } from '../../core/heute';
import { Leistung, Tagesplan, Termin } from '../../core/models';
import {
  AuthService,
  DienstplanService,
  LeistungService,
  TerminService,
} from '../../core/services';
import {
  endeVon,
  freieZeiten,
  ganztags,
  hatBegonnen,
  inOeffnungszeit,
  istOeffnungstag,
  plusTage,
  ueberschneidenSich,
  unpassende,
} from '../../core/termine';
import { SatzPipe, TPipe } from '../../i18n/pipes';
import { SpracheService } from '../../i18n/sprache.service';
import { AnwesenheitWahl } from '../../shared/anwesenheit';
import { fokusAuf } from '../../shared/fokus';
import { Ladefehler } from '../../shared/ladefehler';
import { Laedt } from '../../shared/laedt';
import { TermineGeaendert } from '../../shared/termine-geaendert';
import { leistungsFarbe, leistungsName } from '../kalender/leistungsinfo';
import { TerminOeffner } from '../kalender/termin-oeffner';
import { AufgabenHeute } from './aufgaben-heute';

/** So weit wird nach freien Zeiten und offenen Aufgaben gesucht: heute und die 13 Tage danach. */
const LETZTER_TAG = 13;
/** Mehr Zeilen stehen nicht auf der Startseite, der Rest ist im Kalender. */
const MAX_TERMINE = 8;
const MAX_UNPASSENDE = 3;
/** So viele Tage mit freien Zeiten, und so viele Zeiten je Tag. */
const FREIE_TAGE = 3;
const ZEITEN_JE_TAG = 3;
/** Für so viele Minuten muss eine vorgeschlagene Zeit frei sein. Das reicht für die meisten Leistungen. */
const FREIE_DAUER = 30;

interface FreierTag {
  datum: string;
  zeiten: string[];
}

/** Was die Übersicht auf einmal lädt. */
interface Daten {
  termine: Termin[];
  plaene: Tagesplan[];
  leistungen: Leistung[];
}

/** Was heute ansteht: Termine und Aufgaben heute, die nächsten freien Zeiten und was im Plan zu prüfen ist. */
@Component({
  selector: 'app-arbeitstag',
  imports: [
    AnwesenheitWahl,
    AufgabenHeute,
    Ladefehler,
    Laedt,
    NgTemplateOutlet,
    RouterLink,
    TPipe,
    SatzPipe,
    LucideChevronRight,
    LucideStickyNote,
  ],
  templateUrl: './arbeitstag.html',
  styleUrl: './arbeitstag.css',
})
export class Arbeitstag {
  private readonly oeffner = inject(TerminOeffner);
  private readonly termine = inject(TerminService);
  private readonly dienstplan = inject(DienstplanService);
  private readonly leistungenService = inject(LeistungService);
  protected readonly sprache = inject(SpracheService);

  private readonly sitzung = inject(AuthService).sitzung;
  /** Wer angemeldet ist. Eigene Termine haben eine andere Farbe. */
  protected readonly ich = computed(() => this.sitzung()?.id);

  private readonly injector = inject(Injector);
  private readonly titel = viewChild.required<ElementRef<HTMLElement>>('titel');
  private readonly eingetragen = viewChild<ElementRef<HTMLElement>>('eingetragen');
  /** Gerade wurde eingetragen, ob jemand gekommen ist. Die Zeile wechselt dann vielleicht den Platz. */
  private wechselt = false;

  protected readonly heute = heute;
  protected readonly freieDauer = FREIE_DAUER;
  protected readonly ende = endeVon;
  protected readonly begonnen = hatBegonnen;
  protected readonly nichtVorbei = nichtVorbei;
  protected readonly farbe = leistungsFarbe;
  protected readonly leistung = leistungsName;

  /** Meldet jede Änderung an einem Termin, damit alles neu geladen wird. */
  private readonly stand = new BehaviorSubject<void>(undefined);
  /**
   * undefined, solange zum ersten Mal geladen wird, null, wenn das nicht geklappt hat.
   * Die Seite bleibt oft lange offen. Jede Minute neu geladen, stimmen Uhrzeit und Termine weiterhin.
   */
  private readonly geladen = toSignal(
    merge(
      merge(this.stand, inject(TermineGeaendert).aenderungen).pipe(map(() => false)),
      interval(60_000).pipe(map(() => true)),
    ).pipe(
      // Was sich von selbst wiederholt, meldet bei einem Ausfall nichts.
      switchMap((leise) => {
        const bis = plusTage(heute(), LETZTER_TAG);
        return forkJoin({
          termine: this.termine.list(heute(), bis, false, leise),
          plaene: this.dienstplan.list(heute(), bis, leise),
          leistungen: this.leistungenService.list(leise),
        }).pipe(
          // Ein fehlgeschlagener Aufruf endet ohne Wert.
          defaultIfEmpty(null),
          catchError(() => of(null)),
        );
      }),
      // Bei einem Ausfall bleiben die alten Daten stehen, bis es wieder klappt.
      scan((bisher: Daten | null, neu: Daten | null) => neu ?? bisher, null),
    ),
  );

  /** Es ließ sich noch nie laden. */
  protected readonly fehlt = computed(() => this.geladen() === null);

  protected readonly leistungen = computed(() => this.geladen()?.leistungen ?? []);

  /** Jeder Tag im Zeitraum mit seinen Terminen, der erste ist heute. undefined, solange nichts da ist. */
  private readonly tage = computed(() => {
    const daten = this.geladen();
    return daten?.plaene.map((plan) => ({
      plan,
      termine: daten.termine.filter((t) => t.datum === plan.datum),
    }));
  });

  protected readonly tag = computed(() => {
    const heutiger = this.tage()?.[0];
    if (!heutiger) return null;
    const { plan, termine } = heutiger;
    const kommende = termine.filter(nichtVorbei);
    const vorbei = termine.filter((t) => !nichtVorbei(t));
    return {
      gesamt: termine.length,
      noch: kommende.length,
      termine: kommende.slice(0, MAX_TERMINE),
      /** Alle, damit sich bei jedem eintragen lässt, ob jemand gekommen ist. */
      vorbei: vorbei.filter((t) => !t.anwesenheit),
      /** Hier ist nichts mehr zu tun, deshalb eingeklappt. */
      eingetragen: vorbei.filter((t) => t.anwesenheit),
      /** Beginnen mehrere zugleich, sind alle davon die nächsten. */
      naechste: kommende.find((t) => t.von >= jetzt())?.von,
      leer: !istGeoeffnet(plan)
        ? 'Heute ist geschlossen'
        : termine.length
          ? 'Für heute sind alle Termine vorbei'
          : 'Heute sind keine Termine eingetragen',
    };
  });

  /** Die nächsten Tage mit freien Zeiten, die sich nicht überschneiden. */
  protected readonly freie = computed(() => {
    const gefunden: FreierTag[] = [];
    for (const { plan, termine } of this.tage() ?? []) {
      const { datum } = plan;
      const zeiten: string[] = [];
      for (const von of freieZeiten({ beraterId: '', dauer: FREIE_DAUER }, termine, plan)) {
        const zeit = { von, dauer: FREIE_DAUER };
        const letzte = zeiten.at(-1);
        if (datum === heute() && von < jetzt()) continue;
        if (!inOeffnungszeit(datum, zeit)) continue;
        if (letzte && ueberschneidenSich({ von: letzte, dauer: FREIE_DAUER }, zeit)) continue;
        zeiten.push(von);
        if (zeiten.length === ZEITEN_JE_TAG) break;
      }
      if (zeiten.length) gefunden.push({ datum, zeiten });
      if (gefunden.length === FREIE_TAGE) break;
    }
    return gefunden;
  });

  /**
   * Unpassende Termine zählen auch am Montag und Sonntag, die im Dienstplan nicht zu sehen sind.
   * Einen Eintrag im Dienstplan brauchen nur Öffnungstage.
   */
  protected readonly pruefen = computed(() => {
    const tage = this.tage() ?? [];
    const falsche = tage.flatMap(({ plan, termine }) =>
      unpassende(termine, plan).filter(nichtVorbei),
    );
    return {
      termine: falsche.slice(0, MAX_UNPASSENDE),
      /** Der erste Termin, der nicht mehr in die Karte passt. */
      weiterAb: falsche.at(MAX_UNPASSENDE)?.datum,
      weitere: falsche.length - MAX_UNPASSENDE,
      ohnePlan: tage
        .filter(({ plan }) => !plan.eingetragen && istGeoeffnet(plan))
        .map(({ plan }) => plan.datum),
    };
  });

  constructor() {
    effect(() => {
      this.tag();
      if (!this.wechselt) return;
      this.wechselt = false;
      fokusAuf(this.injector, () => (this.eingetragen() ?? this.titel()).nativeElement);
    });
  }

  protected nachEintrag(): void {
    this.wechselt = true;
    this.neuLaden();
  }

  protected anlegen(datum: string, von: string): void {
    this.oeffner
      .oeffne((aktionen) => aktionen.anlegen({ datum, von }))
      .pipe(finalize(() => this.neuLaden()))
      .subscribe();
  }

  /** Auch nach „Abbrechen“ neu laden: Wurde etwas abgelehnt, steht danach der neue Stand da. */
  protected bearbeiten(termin: Termin): void {
    this.oeffner
      .oeffne((aktionen) => aktionen.bearbeiten(termin))
      .pipe(finalize(() => this.neuLaden()))
      .subscribe();
  }

  neuLaden(): void {
    this.stand.next();
  }
}

const nichtVorbei = (t: Termin): boolean => t.datum !== heute() || endeVon(t) > jetzt();

const istGeoeffnet = (plan: Tagesplan): boolean => istOeffnungstag(plan.datum) && !ganztags(plan);
