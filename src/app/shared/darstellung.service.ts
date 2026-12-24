import { Injectable, effect, signal } from '@angular/core';

/** Die Werte stehen in styles.css bei `data-farbe` und `data-schrift`. Der erste ist der Standard. */
export const FARBEN = [
  { wert: 'tuerkis', name: 'Türkis' },
  { wert: 'perspektive', name: 'Kräftig' },
  { wert: 'grau', name: 'Grau' },
] as const;

/** Schriftnamen sind Eigennamen und werden nicht übersetzt. */
export const SCHRIFTEN = [
  { wert: 'inter', name: 'Inter' },
  { wert: 'nunito', name: 'Nunito' },
  { wert: 'source', name: 'Source Sans' },
  { wert: 'atkinson', name: 'Atkinson' },
] as const;

export type Farbe = (typeof FARBEN)[number]['wert'];
export type Schrift = (typeof SCHRIFTEN)[number]['wert'];

const SPEICHER_FARBE = 'ppms.farbe';
const SPEICHER_SCHRIFT = 'ppms.schrift';

/** Unbekanntes, etwa aus einer älteren Version, wird zum Standard. */
function gespeichert<T extends string>(schluessel: string, auswahl: readonly { wert: T }[]): T {
  const wert = localStorage.getItem(schluessel);
  return (auswahl.find((a) => a.wert === wert) ?? auswahl[0]).wert;
}

/** Farbe und Schrift der Oberfläche. Jede Person wählt sie für ihr Gerät selbst. */
@Injectable({ providedIn: 'root' })
export class DarstellungService {
  readonly farbe = signal<Farbe>(gespeichert(SPEICHER_FARBE, FARBEN));
  readonly schrift = signal<Schrift>(gespeichert(SPEICHER_SCHRIFT, SCHRIFTEN));

  constructor() {
    effect(() => {
      const { dataset } = document.documentElement;
      dataset['farbe'] = this.farbe();
      dataset['schrift'] = this.schrift();
      localStorage.setItem(SPEICHER_FARBE, this.farbe());
      localStorage.setItem(SPEICHER_SCHRIFT, this.schrift());
    });
  }
}
