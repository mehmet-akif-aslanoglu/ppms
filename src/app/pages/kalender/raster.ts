import { Component, computed, inject, input, output, signal } from '@angular/core';
import { LucideZoomIn, LucideZoomOut } from '@lucide/angular';
import { sortierwert } from '../../core/datum';
import { heute } from '../../core/heute';
import { BERATER, Leistung, NeuerTermin, Sperre, Tagesplan, Termin } from '../../core/models';
import {
  OEFFNET,
  Platz,
  SCHLIESST,
  endeVon,
  ganztags,
  istOeffnungstag,
  minuten,
  nebeneinander,
  oeffnungszeit,
  uhrzeit,
} from '../../core/termine';
import { SatzPipe, TPipe } from '../../i18n/pipes';
import { SpracheService } from '../../i18n/sprache.service';
import { leistungsFarbe, leistungsName } from './leistungsinfo';
import { RasterZoom } from './raster-zoom';

/** Eine Spalte im Raster: am Tag „Allgemein“ oder eine Person, in der Woche ein Tag. */
interface Spalte {
  id: string;
  titel: string;
  /** Kleine zweite Zeile im Kopf, zum Beispiel wer da ist. */
  zusatz: string;
  datum: string;
  berater: string | null;
  istHeute: boolean;
  termine: Platz<Termin>[];
  sperren: Sperre[];
  /**
   * Beginn und Ende der Öffnungszeit in Minuten seit OEFFNET. Davor und danach ist die Spalte leicht
   * getönt. Montag und Sonntag ist geschlossen, dann sind beide 0 und die ganze Spalte ist getönt.
   */
  offenAb: number;
  offenBis: number;
}

const RASTER = 30;

/**
 * Zeitraster für Tag und Woche, ab Tablet-Breite.
 * Am Tag stehen unter „Allgemein“ alle Termine. Wer einen eigenen Termin hat, bekommt zusätzlich
 * eine Spalte. Derselbe Termin steht dann zweimal da und wird an beiden Stellen hervorgehoben.
 * Alle Maße hier sind Minuten. Wie hoch eine Minute ist, bestimmt der Zoom (raster-zoom.ts).
 */
@Component({
  selector: 'app-raster',
  imports: [TPipe, SatzPipe, RasterZoom, LucideZoomIn, LucideZoomOut],
  templateUrl: './raster.html',
  styleUrls: ['./raster.css', './raster-termin.css'],
})
export class Raster {
  private readonly sprache = inject(SpracheService);

  readonly modus = input.required<'tag' | 'woche'>();
  /** Ein Tag oder die Woche: Dienstag bis Samstag, Montag und Sonntag nur mit Terminen. */
  readonly tage = input.required<string[]>();
  /** Geplante Termine dieser Tage, nach Datum und Uhrzeit sortiert. */
  readonly termine = input.required<Termin[]>();
  /** Dienstplan für alle gezeigten Tage. Beim Laden kurz leer. */
  readonly plaene = input.required<Tagesplan[]>();
  readonly leistungen = input.required<readonly Leistung[]>();

  readonly anlegen = output<Partial<NeuerTermin>>();
  readonly bearbeiten = output<Termin>();
  /** Wechselt zur Tagesansicht dieses Tages. */
  readonly oeffneTag = output<string>();

  protected readonly zeitraum = computed(() => {
    const tage = this.tage();
    return tage.length === 1
      ? this.sprache.tagLang(tage[0])
      : this.sprache.spanne(tage[0], tage.at(-1)!);
  });

  protected readonly spalten = computed((): Spalte[] => {
    const spalte = (titel: string, datum: string, berater: string | null = null): Spalte => {
      const plan = this.plaene().find((p) => p.datum === datum);
      const zu = plan && ganztags(plan);
      const offen = oeffnungszeit(datum);
      return {
        id: berater ?? datum,
        titel,
        zusatz: plan ? this.zusatz(plan, berater) : '',
        datum,
        berater,
        istHeute: datum === heute(),
        termine: nebeneinander(
          this.termine().filter((t) => t.datum === datum && (!berater || t.berater === berater)),
        ),
        sperren: zu ? [zu] : (plan?.sperren ?? []),
        offenAb: offen ? this.ab(offen.von) : 0,
        offenBis: offen ? this.ab(offen.bis) : 0,
      };
    };
    if (this.modus() === 'woche') {
      return this.tage().map((datum) => spalte(this.sprache.tagKurz(datum), datum));
    }
    const tag = this.tage()[0];
    return [
      spalte(this.sprache.t('Allgemein'), tag),
      ...BERATER.map((b) => spalte(b, tag, b)).filter((s) => s.termine.length > 0),
    ];
  });

  private zusatz(plan: Tagesplan, berater: string | null): string {
    const { anwesend } = plan;
    if (berater) {
      return anwesend && !anwesend.includes(berater) ? this.sprache.t('Nicht da') : '';
    }
    const zu = ganztags(plan);
    if (zu) return this.sprache.t(zu.grund);
    // Montag und Sonntag stehen nicht im Dienstplan.
    if (!istOeffnungstag(plan.datum)) return '';
    const amTag = this.modus() === 'tag';
    if (!anwesend) return amTag ? this.sprache.t('Noch nicht geplant') : '';
    if (amTag && anwesend.length > 0) return anwesend.join(', ');
    return this.sprache.satz('anzahlAnwesend', { n: anwesend.length, gesamt: BERATER.length });
  }

  // ---------- Maße ----------

  protected readonly gesamt = minuten(SCHLIESST) - minuten(OEFFNET);
  protected readonly felder = Array.from({ length: this.gesamt / RASTER }, (_, i) =>
    uhrzeit(minuten(OEFFNET) + i * RASTER),
  );
  protected readonly stunden = this.felder.filter((f) => f.endsWith(':00'));

  /** Minuten seit OEFFNET. */
  protected ab = (uhr: string): number => minuten(uhr) - minuten(OEFFNET);

  /**
   * Breite der Spalten. Beim Reinzoomen bekommt jeder Termin mindestens --spurbreite, Spalten mit
   * gleichzeitigen Terminen werden also breiter als die übrigen.
   */
  protected readonly breiten = computed(() =>
    this.spalten()
      .map(({ berater, termine }) => {
        const spuren = Math.max(1, ...termine.map((p) => p.spuren));
        const mindestens = `calc(${spuren} * var(--spurbreite))`;
        return berater ? `max(var(--personenbreite), ${mindestens})` : `minmax(${mindestens}, 1fr)`;
      })
      .join(' '),
  );

  /** Lage einer Sperre im Raster. Was vor OEFFNET oder nach SCHLIESST liegt, fällt weg. */
  protected flaeche({ zeit }: Sperre): { von: number; dauer: number } {
    const grenze = (uhr: string): number => Math.min(Math.max(this.ab(uhr), 0), this.gesamt);
    const von = grenze(zeit?.von ?? OEFFNET);
    return { von, dauer: grenze(zeit?.bis ?? SCHLIESST) - von };
  }

  /** Vergangene Tage und Zeiten, die in einer Sperre beginnen, lassen sich nicht anklicken. */
  protected zu = (s: Spalte, uhr: string): boolean =>
    sortierwert(s.datum) < sortierwert(heute()) ||
    s.sperren.some(({ zeit }) => !zeit || (zeit.von <= uhr && uhr < zeit.bis));

  // ---------- Termine ----------

  protected leistung = (t: Termin): string => leistungsName(t, this.leistungen());
  protected farbe = (t: Termin): string => leistungsFarbe(t, this.leistungen());

  /** Alles auf einen Blick, auch wenn im Block nicht genug Platz ist. */
  protected hinweis(t: Termin): string {
    const zeile = `${t.von}–${endeVon(t)} ${t.name} · ${this.sprache.t(this.leistung(t))}`;
    return t.berater ? `${zeile} · ${t.berater}` : zeile;
  }

  /** Der Termin, der gerade in „Allgemein“ und bei der Person hervorgehoben ist. */
  protected readonly verbunden = signal<string | null>(null);

  protected verbinde(t: Termin): void {
    this.verbunden.set(this.modus() === 'tag' && t.berater ? t.id : null);
  }

  /** Nur bei Tastaturfokus. Nach einem Mausklick bliebe die Hervorhebung sonst stehen. */
  protected beiFokus(t: Termin, ereignis: Event): void {
    if ((ereignis.target as HTMLElement).matches(':focus-visible')) this.verbinde(t);
  }
}
