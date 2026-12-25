import { Observable, finalize } from 'rxjs';

/**
 * Damit ein Formular nur einmal speichert: Ein zweiter Klick oder Enter schickt nichts mehr.
 * `danach` läuft, wenn ein Wert kommt. Endet die Anfrage ohne Wert, weil sie fehlgeschlagen ist,
 * kann man es noch einmal versuchen.
 */
export function speicherer() {
  let gesperrt = false;
  return <T>(anfrage: () => Observable<T>, danach: (wert: T) => void): void => {
    if (gesperrt) return;
    gesperrt = true;
    let gelungen = false;
    anfrage()
      .pipe(finalize(() => (gesperrt = gelungen)))
      .subscribe((wert) => {
        gelungen = true;
        danach(wert);
      });
  };
}
