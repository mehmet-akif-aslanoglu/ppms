import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, inject, input } from '@angular/core';
import { Leistung, Tagesplan, Termin } from '../../core/models';
import { endeVon, ganztags, istOeffnungstag } from '../../core/termine';
import { TPipe } from '../../i18n/pipes';
import { SpracheService } from '../../i18n/sprache.service';
import { leistungsName } from './leistungsinfo';

/** Was auf dem Blatt steht. */
export interface Terminauszug {
  zeitraum: string;
  /** Gefiltert nach dieser Person, null heißt alle Termine. */
  person: string | null;
  /** Wonach in der Liste gesucht wurde, sonst leer. */
  name: string;
  tage: string[];
  /** Lässt Tage ohne Termine und Sperren weg. */
  nurBelegte: boolean;
  /** Nach Datum und Uhrzeit sortiert, ohne abgesagte. */
  termine: Termin[];
  plaene: Tagesplan[];
  leistungen: readonly Leistung[];
}

/** Die Termine als Papierblatt, nach Tagen gruppiert. Gibt es nur, solange gedruckt wird. */
@Component({
  selector: 'app-terminblatt',
  imports: [NgTemplateOutlet, TPipe],
  templateUrl: './terminblatt.html',
  styleUrl: './terminblatt.css',
  host: { class: 'druckblatt' },
})
export class Terminblatt {
  protected readonly sprache = inject(SpracheService);
  readonly auszug = input.required<Terminauszug>();

  protected readonly ende = endeVon;
  protected readonly leistung = leistungsName;

  protected readonly gruppen = computed(() => {
    const { tage, termine, plaene, nurBelegte } = this.auszug();
    return tage
      .map((datum) => {
        const amTag = termine.filter((t) => t.datum === datum);
        const plan = plaene.find((p) => p.datum === datum);
        // Montag und Sonntag ist ohnehin zu. In Monat und Liste wäre eine Sperre dort nur eine unnötige Zeile.
        const mitSperren = !nurBelegte || istOeffnungstag(datum) || amTag.length > 0;
        const sperren = mitSperren ? [...(plan?.sperren ?? [])] : [];
        sperren.sort((a, b) => (a.zeit?.von ?? '').localeCompare(b.zeit?.von ?? ''));
        return {
          datum,
          sperren,
          // Der erste Termin bleibt mit der Überschrift auf einer Seite.
          erster: amTag.slice(0, 1),
          weitere: amTag.slice(1),
          leer: !amTag.length && !ganztags({ sperren }),
        };
      })
      .filter((g) => !nurBelegte || g.erster.length || g.sperren.length);
  });
  protected readonly mitTelefon = computed(() => this.auszug().termine.some((t) => t.telefon));
  protected readonly spalten = computed(() => (this.mitTelefon() ? 6 : 5));
}
