import { Component, computed, inject, input, output } from '@angular/core';
import { sortierwert } from '../../core/datum';
import { heute } from '../../core/heute';
import { Leistung, NeuerTermin, Sperre, Tagesplan, Termin } from '../../core/models';
import {
  endeVon,
  ganztags,
  istOeffnungstag,
  kalenderwoche,
  terminMoeglich,
} from '../../core/termine';
import { SatzPipe, TPipe } from '../../i18n/pipes';
import { SpracheService } from '../../i18n/sprache.service';
import { leistungsFarbe, leistungsName } from './leistungsinfo';

/**
 * So viele Zeilen passen in eine Zelle. Eine Sperre belegt die erste davon.
 * Gibt es mehr Termine als Platz, ersetzt „+n weitere“ die letzte Zeile.
 */
const ZEILEN = 3;

/**
 * Monatsübersicht mit sechs Wochen.
 * Ist wenig Platz, stehen statt der Termine nur Punkte da und die ganze Zelle öffnet den Tag.
 */
@Component({
  selector: 'app-monat',
  imports: [SatzPipe, TPipe],
  templateUrl: './monat.html',
  styleUrl: './monat.css',
})
export class Monat {
  protected readonly sprache = inject(SpracheService);

  /** Irgendein Tag im gezeigten Monat. */
  readonly datum = input.required<string>();
  /** 42 Tage ab Montag, siehe monatsraster(). */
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

  protected readonly wochentage = computed(() =>
    this.tage()
      .slice(0, 7)
      .map((tag) => ({
        lang: this.sprache.wochentag(tag),
        kurz: this.sprache.wochentag(tag, 'short'),
      })),
  );

  protected readonly wochen = computed(() => {
    const zellen = this.tage().map((tag) => this.zelle(tag));
    return [0, 1, 2, 3, 4, 5].map((woche) => ({
      nummer: kalenderwoche(this.tage()[woche * 7]),
      zellen: zellen.slice(woche * 7, woche * 7 + 7),
    }));
  });

  private zelle(datum: string) {
    const termine = this.termine()
      .filter((t) => t.datum === datum)
      .map((termin) => ({
        termin,
        farbe: leistungsFarbe(termin, this.leistungen()),
        hinweis: this.hinweis(termin),
      }));
    const sperren = this.sperren(datum);
    const voll = ganztags({ sperren });
    const platz = sperren.length ? ZEILEN - 1 : ZEILEN;
    const sichtbar = termine.length <= platz ? termine : termine.slice(0, platz - 1);
    const buchbar = !voll && terminMoeglich(datum);
    return {
      datum,
      nummer: Number(datum.slice(0, 2)),
      name: this.sprache.tagLang(datum),
      imMonat: datum.slice(3) === this.datum().slice(3),
      istHeute: datum === heute(),
      buchbar,
      // Getönt ist, was geschlossen ist. Montag und Sonntag lassen sich trotzdem Termine anlegen.
      ruhig: !!voll || !istOeffnungstag(datum),
      vorbei: sortierwert(datum) < sortierwert(heute()),
      sperre: (voll ? [voll] : sperren).map((s) => this.sperrText(s)).join(', '),
      sperrHinweis: sperren.map((s) => this.sperrHinweis(s)).join('\n'),
      anzahl: termine.length,
      sichtbar,
      weitere: termine.length - sichtbar.length,
      punkte: termine.slice(0, 3),
    };
  }

  /** Sperren eines Tages nach Uhrzeit. */
  private sperren(datum: string): Sperre[] {
    const plan = this.plaene().find((p) => p.datum === datum);
    return [...(plan?.sperren ?? [])].sort((a, b) =>
      (a.zeit?.von ?? '').localeCompare(b.zeit?.von ?? ''),
    );
  }

  private sperrText(s: Sperre): string {
    const text = this.sprache.t(s.notiz || s.grund);
    return s.zeit ? `${s.zeit.von}–${s.zeit.bis} ${text}` : text;
  }

  private sperrHinweis(s: Sperre): string {
    const grund = this.sprache.t(s.grund);
    const text = s.notiz ? `${grund}: ${this.sprache.t(s.notiz)}` : grund;
    return s.zeit ? `${s.zeit.von}–${s.zeit.bis} ${text}` : text;
  }

  private hinweis(t: Termin): string {
    const leistung = this.sprache.t(leistungsName(t, this.leistungen()));
    const berater = t.beraterId ? t.berater : this.sprache.t('Allgemein');
    return `${t.von}–${endeVon(t)} ${t.name} · ${leistung} · ${berater}`;
  }
}
