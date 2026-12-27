import { inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { Subject, catchError, defaultIfEmpty, of, startWith, switchMap } from 'rxjs';
import { StatsService } from '../core/services';

/**
 * Die Zahlen für Übersicht und Berichte. `statistik` ist undefined, solange geladen wird,
 * und null, wenn das nicht geklappt hat. Nur beim Anlegen einer Komponente aufrufen.
 */
export function ladeStatistik() {
  const service = inject(StatsService);
  const nochmal = new Subject<void>();
  const statistik = toSignal(
    nochmal.pipe(
      startWith(undefined),
      switchMap(() =>
        service.overview().pipe(
          // Ein fehlgeschlagener Aufruf endet ohne Wert.
          defaultIfEmpty(null),
          catchError(() => of(null)),
          startWith(undefined),
        ),
      ),
    ),
  );
  return { statistik, nochmal: () => nochmal.next() };
}
