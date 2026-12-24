import { Injectable, Injector, inject } from '@angular/core';
import { EMPTY, Observable, defer, finalize, from, switchMap } from 'rxjs';
import { Termin } from '../../core/models';
import type { TerminAktionen } from './termin-aktionen';

/** Lädt den großen Termin-Dialog erst beim Klick, damit die Startseite klein bleibt. */
@Injectable({ providedIn: 'root' })
export class TerminOeffner {
  private readonly injector = inject(Injector);
  /** Solange der Dialog lädt oder offen ist. Ein Doppelklick würde ihn sonst zweimal öffnen. */
  private offen = false;

  oeffne(aktion: (aktionen: TerminAktionen) => Observable<Termin>): Observable<Termin> {
    return defer(() => {
      if (this.offen) return EMPTY;
      this.offen = true;
      return from(import('./termin-aktionen')).pipe(
        switchMap((m) => aktion(this.injector.get(m.TerminAktionen))),
        finalize(() => (this.offen = false)),
      );
    });
  }
}
