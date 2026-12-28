import { signal } from '@angular/core';
import { Observable, finalize } from 'rxjs';

/**
 * Damit ein Formular nur einmal speichert: Ein zweiter Klick oder Enter schickt nichts mehr.
 * `danach` läuft, wenn ein Wert kommt. Endet die Anfrage ohne Wert, weil sie fehlgeschlagen ist,
 * kann man es noch einmal versuchen. `laeuft` ist true, solange die Anfrage unterwegs ist.
 */
export function speicherer() {
  let gesperrt = false;
  const laeuft = signal(false);
  const speichere = <T>(anfrage: () => Observable<T>, danach: (wert: T) => void): void => {
    if (gesperrt) return;
    gesperrt = true;
    laeuft.set(true);
    let gelungen = false;
    anfrage()
      .pipe(
        finalize(() => {
          gesperrt = gelungen;
          laeuft.set(false);
        }),
      )
      .subscribe((wert) => {
        gelungen = true;
        danach(wert);
      });
  };
  return Object.assign(speichere, { laeuft: laeuft.asReadonly() });
}
