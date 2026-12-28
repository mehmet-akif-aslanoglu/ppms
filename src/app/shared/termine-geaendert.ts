import { Injectable } from '@angular/core';
import { Subject } from 'rxjs';

/**
 * Sagt Seiten mit Terminen, dass sie neu laden sollen. Gebraucht für „Rückgängig“ in der Meldung,
 * wenn das Fenster oder die Zeile, von der es kommt, schon weg ist.
 */
@Injectable({ providedIn: 'root' })
export class TermineGeaendert {
  private readonly geaendert = new Subject<void>();
  readonly aenderungen = this.geaendert.asObservable();

  melde(): void {
    this.geaendert.next();
  }
}
