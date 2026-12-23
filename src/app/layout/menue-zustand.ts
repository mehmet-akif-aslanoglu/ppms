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

  schliesse(): void {
    if (!this.offen()) return;
    this.offen.set(false);
    // Erst wenn der Inhalt wieder bedienbar ist, kann der Menü-Knopf den Fokus bekommen.
    setTimeout(() => this.ausloeser?.focus());
  }
}
