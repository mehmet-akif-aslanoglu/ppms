import { Component, computed, effect, inject, output } from '@angular/core';
import { jahrVon } from '../../core/datum';
import { heute } from '../../core/heute';
import { formatGanzeEuro } from '../../core/zahlen';
import { SatzPipe, TPipe, ZahlPipe } from '../../i18n/pipes';
import { SpracheService } from '../../i18n/sprache.service';
import { Ladefehler } from '../../shared/ladefehler';
import { Laedt } from '../../shared/laedt';
import { ladeStatistik } from '../../shared/statistik';
import { Kennzahlen } from './kennzahlen';
import { ThemenDiagramm } from './themen-diagramm';

const QUELLEN_FARBEN = ['#35c2d1', '#f2b544', '#ef7b5c', '#5b93d6', '#7db86a', '#d77fa6'];

/** Die Kennzahlen, Diagramme und Tabellen auf der Seite „Berichte“. */
@Component({
  selector: 'app-auswertungen',
  imports: [Kennzahlen, ThemenDiagramm, Ladefehler, Laedt, TPipe, SatzPipe, ZahlPipe],
  templateUrl: './auswertungen.html',
  styleUrl: './auswertungen.css',
})
export class Auswertungen {
  private readonly sprache = inject(SpracheService);

  protected readonly euro = formatGanzeEuro;
  protected readonly jahr = jahrVon(heute());
  private readonly zahlen = ladeStatistik();
  protected readonly statistik = this.zahlen.statistik;
  protected readonly nochmal = this.zahlen.nochmal;

  /** false, solange geladen wird. Auch nach einem Ausfall true. */
  readonly fertig = output<boolean>();

  constructor() {
    effect(() => this.fertig.emit(this.statistik() !== undefined));
  }

  /** Balkenlänge im Vergleich zur häufigsten Art. */
  protected readonly arten = computed(() => {
    const arten = this.statistik()?.arten ?? [];
    const max = Math.max(1, ...arten.map((a) => a.anzahl));
    return arten.map((a) => ({ ...a, breite: (a.anzahl / max) * 100 }));
  });

  /** So viele Mitglieder haben etwas angegeben. */
  protected readonly mitAngabe = computed(() =>
    (this.statistik()?.quellen ?? []).reduce((summe, q) => summe + q.anzahl, 0),
  );

  protected readonly quellen = computed(() => {
    const summe = this.mitAngabe();
    // Ohne eine einzige Angabe gibt es nichts zu teilen.
    if (!summe) return [];
    return (this.statistik()?.quellen ?? []).map((q, i) => ({
      ...q,
      farbe: QUELLEN_FARBEN[i],
      prozent: this.sprache.prozent(q.anzahl / summe),
    }));
  });
}
