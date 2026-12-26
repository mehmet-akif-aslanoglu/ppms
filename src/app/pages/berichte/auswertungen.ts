import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { BehaviorSubject, catchError, defaultIfEmpty, of, switchMap } from 'rxjs';
import { jahrVon } from '../../core/datum';
import { heute } from '../../core/heute';
import { StatsService } from '../../core/services';
import { formatGanzeEuro } from '../../core/zahlen';
import { SatzPipe, TPipe, ZahlPipe } from '../../i18n/pipes';
import { SpracheService } from '../../i18n/sprache.service';
import { Ladefehler } from '../../shared/ladefehler';
import { ThemenDiagramm } from './themen-diagramm';

const QUELLEN_FARBEN = [
  '#35c2d1',
  '#f2b544',
  '#ef7b5c',
  '#5b93d6',
  '#7db86a',
  '#d77fa6',
  'var(--quelle-fehlt)',
];

/** Die Diagramme und Tabellen auf der Seite „Berichte“. */
@Component({
  selector: 'app-auswertungen',
  imports: [ThemenDiagramm, TPipe, SatzPipe, ZahlPipe, Ladefehler],
  templateUrl: './auswertungen.html',
  styleUrl: './auswertungen.css',
})
export class Auswertungen {
  private readonly sprache = inject(SpracheService);

  protected readonly euro = formatGanzeEuro;
  protected readonly jahr = jahrVon(heute());
  private readonly stats = inject(StatsService);
  /** Meldet „Noch einmal versuchen“. */
  private readonly ladeStand = new BehaviorSubject<void>(undefined);
  /** undefined, solange geladen wird, und null, wenn das Laden gescheitert ist. */
  protected readonly statistik = toSignal(
    this.ladeStand.pipe(
      switchMap(() =>
        this.stats.overview().pipe(
          // Bei einem Ausfall endet das Laden ohne Wert.
          catchError(() => of(null)),
          defaultIfEmpty(null),
        ),
      ),
    ),
  );

  /** Balkenlänge im Vergleich zur häufigsten Art. */
  protected readonly arten = computed(() => {
    const arten = this.statistik()?.arten ?? [];
    const max = Math.max(1, ...arten.map((a) => a.anzahl));
    return arten.map((a) => ({ ...a, breite: (a.anzahl / max) * 100 }));
  });

  protected readonly quellen = computed(() => {
    const quellen = this.statistik()?.quellen ?? [];
    // Mindestens 1, sonst stünde ohne Mitglieder „NaN“ da.
    const summe = Math.max(
      1,
      quellen.reduce((s, q) => s + q.anzahl, 0),
    );
    return quellen.map((q, i) => ({
      ...q,
      farbe: QUELLEN_FARBEN[i],
      prozent: this.sprache.prozent(q.anzahl / summe),
    }));
  });

  protected ladeZahlen(): void {
    this.ladeStand.next();
  }
}
