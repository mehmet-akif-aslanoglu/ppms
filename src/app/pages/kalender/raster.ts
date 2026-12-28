import { Component, computed, inject, input, output, signal } from '@angular/core';
import { LucideZoomIn, LucideZoomOut } from '@lucide/angular';
import { heute, jetzt } from '../../core/heute';
import { Berater, Leistung, NeuerTermin, Sperre, Tagesplan, Termin } from '../../core/models';
import {
  OEFFNET,
  Platz,
  SCHLIESST,
  endeVon,
  ganztags,
  istOeffnungstag,
  minuten,
  mitAnwesenden,
  nebeneinander,
  oeffnungszeit,
  terminMoeglich,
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
  /** Die Person der Spalte, sonst "". */
  beraterId: string;
  /** Ein Klick auf eine freie Zeit schlägt diese Person vor. Wer inaktiv ist, steht nicht zur Wahl. */
  vorgabe: string;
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
  /** Alle aktiven Personen. */
  readonly personen = input.required<Berater[]>();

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
    const spalte = (titel: string, datum: string, beraterId = ''): Spalte => {
      const plan = this.plaene().find((p) => p.datum === datum);
      const zu = plan && ganztags(plan);
      const offen = oeffnungszeit(datum);
      return {
        id: beraterId || datum,
        titel,
        zusatz: plan ? this.zusatz(plan, beraterId) : '',
        datum,
        beraterId,
        vorgabe: this.personen().some((p) => p.id === beraterId) ? beraterId : '',
        istHeute: datum === heute(),
        termine: nebeneinander(
          this.termine().filter(
            (t) => t.datum === datum && (!beraterId || t.beraterId === beraterId),
          ),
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
    // Zuerst die Aktiven, dahinter wer noch einen Termin hat und nicht mehr aktiv ist.
    const personen = new Map(this.personen().map((p) => [p.id, p.name]));
    for (const t of this.termine()) {
      if (t.datum === tag && t.beraterId) personen.set(t.beraterId, t.berater);
    }
    return [
      spalte(this.sprache.t('Allgemein'), tag),
      ...[...personen]
        .map(([id, name]) => spalte(name, tag, id))
        .filter((s) => s.termine.length > 0),
    ];
  });

  private zusatz(plan: Tagesplan, beraterId: string): string {
    const { eingetragen, anwesend, rezeptionId } = plan;
    if (beraterId) {
      if (eingetragen && !anwesend.some((p) => p.id === beraterId))
        return this.sprache.t('Nicht da');
      return beraterId === rezeptionId ? this.sprache.t('Rezeption') : '';
    }
    const zu = ganztags(plan);
    if (zu) return this.sprache.t(zu.grund);
    // Montag und Sonntag stehen nicht im Dienstplan.
    if (!istOeffnungstag(plan.datum)) return '';
    const amTag = this.modus() === 'tag';
    if (!eingetragen) return amTag ? this.sprache.t('Noch nicht geplant') : '';
    if (amTag && anwesend.length > 0) {
      const rezeption = ` (${this.sprache.t('Rezeption')})`;
      return anwesend.map((p) => (p.id === rezeptionId ? p.name + rezeption : p.name)).join(', ');
    }
    const gesamt = mitAnwesenden(this.personen(), [plan]).length;
    return this.sprache.satz('anzahlAnwesend', { n: anwesend.length, gesamt });
  }

  // ---------- Maße ----------

  protected readonly gesamt = minuten(SCHLIESST) - minuten(OEFFNET);
  protected readonly felder = Array.from({ length: this.gesamt / RASTER }, (_, i) =>
    uhrzeit(minuten(OEFFNET) + i * RASTER),
  );
  protected readonly stunden = this.felder.filter((f) => f.endsWith(':00'));

  /** Minuten seit OEFFNET. */
  protected ab = (uhr: string): number => minuten(uhr) - minuten(OEFFNET);

  /** Die Linie für „jetzt“, wenn heute zu sehen ist. Sie rückt weiter, wenn der Kalender neu lädt. */
  protected readonly linie = computed(() => {
    const uhr = jetzt();
    const von = this.ab(uhr);
    const zuSehen = this.spalten().some((s) => s.istHeute) && von >= 0 && von <= this.gesamt;
    return zuSehen ? { uhr, von } : null;
  });

  /**
   * Breite der Spalten. Beim Reinzoomen bekommt jeder Termin mindestens --spurbreite, Spalten mit
   * gleichzeitigen Terminen werden also breiter als die übrigen.
   */
  protected readonly breiten = computed(() =>
    this.spalten()
      .map(({ beraterId, termine }) => {
        const spuren = Math.max(1, ...termine.map((p) => p.spuren));
        const mindestens = `calc(${spuren} * var(--spurbreite))`;
        return beraterId
          ? `max(var(--personenbreite), ${mindestens})`
          : `minmax(${mindestens}, 1fr)`;
      })
      .join(' '),
  );

  /** Lage einer Sperre im Raster. Was vor OEFFNET oder nach SCHLIESST liegt, fällt weg. */
  protected flaeche({ zeit }: Sperre): { von: number; dauer: number } {
    const grenze = (uhr: string): number => Math.min(Math.max(this.ab(uhr), 0), this.gesamt);
    const von = grenze(zeit?.von ?? OEFFNET);
    return { von, dauer: grenze(zeit?.bis ?? SCHLIESST) - von };
  }

  /** Vergangene Tage, Tage in mehr als 1 Jahr und Zeiten, die in einer Sperre beginnen, lassen sich nicht anklicken. */
  protected zu = (s: Spalte, uhr: string): boolean =>
    !terminMoeglich(s.datum) ||
    s.sperren.some(({ zeit }) => !zeit || (zeit.von <= uhr && uhr < zeit.bis));

  // ---------- Termine ----------

  protected leistung = (t: Termin): string => leistungsName(t, this.leistungen());
  protected farbe = (t: Termin): string => leistungsFarbe(t, this.leistungen());

  /** Alles auf einen Blick, auch wenn im Block nicht genug Platz ist. */
  protected hinweis(t: Termin): string {
    const zeile = `${t.von}–${endeVon(t)} ${t.name} · ${this.sprache.t(this.leistung(t))}`;
    return t.beraterId ? `${zeile} · ${t.berater}` : zeile;
  }

  /** Der Termin, der gerade in „Allgemein“ und bei der Person hervorgehoben ist. */
  protected readonly verbunden = signal<string | null>(null);

  protected verbinde(t: Termin): void {
    this.verbunden.set(this.modus() === 'tag' && t.beraterId ? t.id : null);
  }

  /** Nur bei Tastaturfokus. Nach einem Mausklick bliebe die Hervorhebung sonst stehen. */
  protected beiFokus(t: Termin, ereignis: Event): void {
    if ((ereignis.target as HTMLElement).matches(':focus-visible')) this.verbinde(t);
  }
}
