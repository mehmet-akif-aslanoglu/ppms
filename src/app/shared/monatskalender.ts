import {
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  signal,
} from '@angular/core';
import { DIALOG_DATA, Dialog, DialogRef } from '@angular/cdk/dialog';
import { GlobalPositionStrategy } from '@angular/cdk/overlay';
import { LucideChevronLeft, LucideChevronRight } from '@lucide/angular';
import { firstValueFrom } from 'rxjs';
import { formatDatum, jahrVon, parseDatum } from '../core/datum';
import { heute } from '../core/heute';
import { ganzeWoche, monatsraster, plusTage } from '../core/termine';
import { TPipe } from '../i18n/pipes';
import { SpracheService } from '../i18n/sprache.service';

/** So groß ist der Kalender immer, siehe die Stile unten. */
const BREITE = 298;
const HOEHE = 326;
/** Abstand zum Rand des Bildschirms. */
const RAND = 8;

type TagHinweis = (datum: string) => string | null;

interface KalenderDaten {
  /** Der Tag im Feld, leer, wenn dort noch keiner steht. */
  gewaehlt: string;
  tagHinweis?: TagHinweis;
}

/** Ganz am Rand gibt es für die Tage davor oder danach kein gültiges Datum mehr. */
const darstellbar = (datum: string): boolean => jahrVon(datum) > 1900 && jahrVon(datum) < 9999;

/** Derselbe Tag in einem anderen Monat, höchstens dessen letzter Tag. */
function plusMonate(datum: string, monate: number): string {
  const d = parseDatum(datum)!;
  const letzter = new Date(d.getFullYear(), d.getMonth() + monate + 1, 0);
  letzter.setDate(Math.min(d.getDate(), letzter.getDate()));
  return formatDatum(letzter);
}

/**
 * Ein Monat zum Anklicken. Mit den Pfeiltasten geht es von Tag zu Tag, mit Bild auf und Bild ab
 * von Monat zu Monat, mit Pos1 und Ende an den Rand der Woche.
 */
@Component({
  selector: 'app-monatskalender',
  imports: [TPipe, LucideChevronLeft, LucideChevronRight],
  host: { '(keydown)': 'taste($event)' },
  template: `
    <header>
      <button
        type="button"
        class="knopf still nur-icon"
        [attr.aria-label]="'Vorheriger Monat' | t"
        (click)="blaettere(-1)"
      >
        <svg lucideChevronLeft></svg>
      </button>
      <strong aria-live="polite">{{ titel() }}</strong>
      <button
        type="button"
        class="knopf still nur-icon"
        [attr.aria-label]="'Nächster Monat' | t"
        (click)="blaettere(1)"
      >
        <svg lucideChevronRight></svg>
      </button>
    </header>
    <div class="raster" aria-hidden="true">
      @for (name of wochentage(); track $index) {
        <span class="klein">{{ name }}</span>
      }
    </div>
    <div class="raster">
      @for (tag of tage(); track tag.datum) {
        <button
          type="button"
          class="tag"
          [class.fremd]="tag.fremd"
          [class.heute]="tag.istHeute"
          [class.blass]="tag.hinweis"
          [class.gewaehlt]="tag.datum === gewaehlt"
          [attr.data-tag]="tag.datum"
          [attr.tabindex]="tag.datum === aktiv() ? 0 : -1"
          [attr.aria-label]="tag.name"
          [attr.title]="tag.hinweis"
          [attr.aria-current]="tag.istHeute ? 'date' : null"
          [attr.aria-pressed]="tag.datum === gewaehlt"
          (click)="ref.close(tag.datum)"
        >
          {{ tag.nummer }}
        </button>
      }
    </div>
  `,
  styles: `
    :host {
      display: block;
      width: 298px;
      max-height: calc(100dvh - 16px);
      padding: 8px;
      overflow-y: auto;
      border: 1px solid var(--field-line);
      border-radius: var(--radius-feld);
      background: var(--card);
      box-shadow: var(--schatten-hoch);
    }
    header {
      display: flex;
      align-items: center;
      justify-content: space-between;
    }
    .knopf.nur-icon {
      width: 40px;
      min-height: 40px;
    }
    /* 7 × 40 px, damit alles auch bei 320 px Breite Platz hat. */
    .raster {
      display: grid;
      grid-template-columns: repeat(7, 40px);
      text-align: center;
    }
    .raster .klein {
      line-height: 28px;
    }
    .tag {
      height: 40px;
      padding: 0;
      border: 0;
      border-radius: var(--radius-innen);
      background: transparent;
    }
    @media (hover: hover) {
      .tag:hover {
        background: var(--raised);
      }
    }
    .fremd,
    .blass {
      color: var(--text-3);
    }
    /* Heute hat einen Rand, der gewählte Tag ist gefüllt. */
    .heute {
      box-shadow: inset 0 0 0 2px var(--accent);
      font-weight: 700;
    }
    .gewaehlt,
    .gewaehlt:hover {
      background: var(--accent);
      font-weight: 700;
      color: #fff;
    }
    .heute.gewaehlt {
      box-shadow:
        inset 0 0 0 2px var(--accent),
        inset 0 0 0 4px var(--card);
    }
    .tag:focus-visible {
      outline-offset: -1px;
    }
  `,
})
export class Monatskalender {
  private readonly sprache = inject(SpracheService);
  private readonly injector = inject(Injector);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  protected readonly ref = inject<DialogRef<string>>(DialogRef);
  private readonly daten = inject<KalenderDaten>(DIALOG_DATA);
  protected readonly gewaehlt = this.daten.gewaehlt;

  /** Der Tag, auf dem die Pfeiltasten stehen. Sein Monat ist zu sehen. */
  protected readonly aktiv = signal(
    this.gewaehlt && darstellbar(this.gewaehlt) ? this.gewaehlt : heute(),
  );
  protected readonly titel = computed(() => this.sprache.monatJahr(this.aktiv()));
  protected readonly wochentage = computed(() =>
    ganzeWoche(this.aktiv()).map((tag) => this.sprache.wochentag(tag, 'short')),
  );
  /** Immer sechs Wochen ab Montag, so bleibt der Kalender beim Blättern gleich hoch. */
  protected readonly tage = computed(() => {
    const monat = this.aktiv().slice(2);
    return monatsraster(this.aktiv()).map((datum) => {
      const istHeute = datum === heute();
      const text = this.daten.tagHinweis?.(datum);
      const hinweis = text ? this.sprache.t(text) : null;
      const name = [this.sprache.tagLang(datum), istHeute && this.sprache.t('Heute'), hinweis];
      return {
        datum,
        nummer: Number(datum.slice(0, 2)),
        fremd: !datum.endsWith(monat),
        istHeute,
        hinweis,
        name: name.filter(Boolean).join(', '),
      };
    });
  });

  protected blaettere(monate: number): void {
    this.gehe(plusMonate(this.aktiv(), monate));
  }

  protected taste(e: KeyboardEvent): void {
    // Die Pfeile gelten nur auf einem Tag, nicht auf den Knöpfen zum Blättern.
    if (!(e.target as HTMLElement).hasAttribute('data-tag')) return;
    const tag = this.aktiv();
    const ziele: Record<string, () => string> = {
      ArrowLeft: () => plusTage(tag, -1),
      ArrowRight: () => plusTage(tag, 1),
      ArrowUp: () => plusTage(tag, -7),
      ArrowDown: () => plusTage(tag, 7),
      Home: () => ganzeWoche(tag)[0],
      End: () => ganzeWoche(tag)[6],
      PageUp: () => plusMonate(tag, -1),
      PageDown: () => plusMonate(tag, 1),
    };
    const ziel = ziele[e.key];
    if (!ziel) return;
    e.preventDefault();
    if (this.gehe(ziel())) this.fokussiere();
  }

  private gehe(datum: string): boolean {
    if (!darstellbar(datum)) return false;
    this.aktiv.set(datum);
    return true;
  }

  private fokussiere(): void {
    afterNextRender(
      () =>
        this.host
          .querySelector<HTMLElement>(`[data-tag="${this.aktiv()}"]`)
          ?.focus({ preventScroll: true }),
      { injector: this.injector },
    );
  }
}

/**
 * Öffnet den Kalender beim Knopf eines Datumsfelds, darunter oder, wenn dort kein Platz ist, darüber.
 * Liefert den gewählten Tag oder undefined, z. B. nach Esc oder einem Klick daneben.
 * Tage, zu denen `tagHinweis` einen Text liefert, sind blass. Mit `links` steht der Kalender am
 * linken Rand des Knopfs statt am rechten.
 */
export function waehleTag(
  injector: Injector,
  knopf: HTMLElement,
  ariaLabel: string,
  bisher: string,
  wahl: { tagHinweis?: TagHinweis; links?: boolean } = {},
): Promise<string | undefined> {
  const feld = knopf.getBoundingClientRect();
  const rand = wahl.links ? feld.left : feld.right - BREITE;
  const links = Math.min(rand, window.innerWidth - BREITE - RAND);
  const passtDarunter = feld.bottom + 4 + HOEHE + RAND <= window.innerHeight;
  const oben = passtDarunter ? feld.bottom + 4 : feld.top - 4 - HOEHE;
  const datum = parseDatum(bisher);
  const ref = injector.get(Dialog).open<string>(Monatskalender, {
    data: {
      gewaehlt: datum ? formatDatum(datum) : '',
      tagHinweis: wahl.tagHinweis,
    } satisfies KalenderDaten,
    ariaLabel,
    backdropClass: 'cdk-overlay-transparent-backdrop',
    autoFocus: '[data-tag][tabindex="0"]',
    restoreFocus: knopf,
    positionStrategy: new GlobalPositionStrategy()
      .left(`${Math.max(RAND, links)}px`)
      .top(`${Math.max(RAND, oben)}px`),
  });
  return firstValueFrom(ref.closed);
}
