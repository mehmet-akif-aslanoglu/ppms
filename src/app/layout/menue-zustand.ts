import { Injectable, signal } from '@angular/core';

/** Merkt sich, ob das Seitenmenü auf schmalen Bildschirmen aufgeklappt ist. */
@Injectable({ providedIn: 'root' })
export class MenueZustand {
  readonly offen = signal(false);
  private ausloeser?: HTMLElement;

  oeffne(ausloeser: HTMLElement): void {
    this.ausloeser = ausloeser;
    this.offen.set(true);
  }

  /**
   * Danach steht der Fokus wieder auf dem Menü-Knopf. Öffnet sich stattdessen ein Dialog, mit `false`
   * aufrufen und dem Dialog den gelieferten Knopf als `restoreFocus` geben. War das Menü gar nicht
   * offen, kommt undefined.
   */
  schliesse(fokusZurueck = true): HTMLElement | undefined {
    if (!this.offen()) return undefined;
    this.offen.set(false);
    // Erst wenn der Inhalt wieder bedienbar ist, kann der Menü-Knopf den Fokus bekommen.
    if (fokusZurueck) setTimeout(() => this.ausloeser?.focus());
    return this.ausloeser;
  }
}
