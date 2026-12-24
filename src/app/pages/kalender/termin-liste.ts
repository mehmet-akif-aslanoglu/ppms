import { Component, computed, inject, input, output } from '@angular/core';
import { parseDatum, sortierwert } from '../../core/datum';
import { heute } from '../../core/heute';
import { Leistung, Sperre, Tagesplan, Termin } from '../../core/models';
import { endeVon, ganztags, istOeffnungstag } from '../../core/termine';
import { TPipe } from '../../i18n/pipes';
import { SpracheService } from '../../i18n/sprache.service';
import { leistungsFarbe, leistungsName } from './leistungsinfo';

/** Termine und Sperren nach Tagen untereinander. */
@Component({
  selector: 'app-termin-liste',
  imports: [TPipe],
  templateUrl: './termin-liste.html',
  styleUrl: './termin-liste.css',
})
export class TerminListe {
  protected readonly sprache = inject(SpracheService);

  /** Genau diese Tage erscheinen, auch ohne Termine. Ohne Angabe alle Tage mit Terminen oder Sperren. */
  readonly tage = input<string[]>([]);
  /** Nach Datum und Uhrzeit sortiert, auch abgesagte. */
  readonly termine = input.required<Termin[]>();
  /** Dienstplan für alle gezeigten Tage. Beim Laden kurz leer. */
  readonly plaene = input.required<Tagesplan[]>();
  readonly leistungen = input.required<readonly Leistung[]>();

  readonly bearbeiten = output<Termin>();
  /** Wechselt zur Tagesansicht dieses Tages. */
  readonly oeffneTag = output<string>();

  protected readonly heute = heute();
  protected readonly ende = endeVon;
  protected readonly farbe = leistungsFarbe;
  protected readonly leistung = leistungsName;

  protected readonly gruppen = computed(() => {
    const proTag = new Map<string, Termin[]>(this.tage().map((datum) => [datum, []]));
    for (const t of this.termine()) {
      const bisher = proTag.get(t.datum);
      if (bisher) bisher.push(t);
      else if (!this.tage().length) proTag.set(t.datum, [t]);
    }
    const sperren = this.sperrenProTag(new Set(proTag.keys()));
    for (const datum of sperren.keys()) {
      if (!proTag.has(datum)) proTag.set(datum, []);
    }
    // „Dez, Mi“ oder „Ara, Çar“, ohne die Punkte der deutschen Abkürzungen
    const kurz = new Intl.DateTimeFormat(this.sprache.sprache() === 'tr' ? 'tr-TR' : 'de-AT', {
      month: 'short',
    });
    return [...proTag]
      .map(([datum, termine]) => {
        const tag = parseDatum(datum)!;
        const monat = kurz.format(tag);
        const wochentag = this.sprache.wochentag(datum, 'short');
        const gesperrt = sperren.get(datum) ?? [];
        return {
          datum,
          termine,
          sperren: gesperrt.map((s) => ({ ...s, text: this.sperrText(s) })),
          leer: this.tage().length > 0 && !termine.length && !ganztags({ sperren: gesperrt }),
          nummer: tag.getDate(),
          text: `${monat}, ${wochentag}`.replaceAll('.', ''),
        };
      })
      .sort((a, b) => (sortierwert(a.datum) < sortierwert(b.datum) ? -1 : 1));
  });

  /**
   * Sperren je Tag, nach Uhrzeit. Ohne feste Tage steht eine mehrtägige Sperre nur an ihrem ersten
   * Öffnungstag und an Tagen, die wegen ihrer Termine ohnehin erscheinen.
   */
  private sperrenProTag(gezeigt: Set<string>): Map<string, Sperre[]> {
    const proTag = new Map<string, Sperre[]>();
    const schonGezeigt = new Set<string>();
    for (const { datum, sperren } of this.plaene()) {
      const sichtbar = sperren.filter((s) => {
        if (gezeigt.has(datum)) return true;
        if (this.tage().length) return false;
        return s.von === s.bis || (istOeffnungstag(datum) && !schonGezeigt.has(s.id));
      });
      if (!sichtbar.length) continue;
      sichtbar.forEach((s) => schonGezeigt.add(s.id));
      sichtbar.sort((a, b) => (a.zeit?.von ?? '').localeCompare(b.zeit?.von ?? ''));
      proTag.set(datum, sichtbar);
    }
    return proTag;
  }

  /** In der Liste mit Zeitraum, weil dort nicht jeder gesperrte Tag erscheint. */
  private sperrText(s: Sperre): string {
    const zeitraum = this.tage().length || s.von === s.bis ? '' : `${s.von} – ${s.bis}`;
    return [zeitraum, s.notiz].filter(Boolean).join(' · ');
  }
}
