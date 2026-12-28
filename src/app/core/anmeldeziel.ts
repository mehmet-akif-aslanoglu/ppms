import { Injectable } from '@angular/core';

/** Wohin es nach dem Anmelden geht, wenn man eine bestimmte Seite geöffnet hat. Nur im Speicher. */
@Injectable({ providedIn: 'root' })
export class Anmeldeziel {
  private ziel = '/';

  merke(url: string): void {
    this.ziel = url;
  }

  /** Gibt das Ziel einmal zurück, danach gilt wieder die Übersicht. */
  nimm(): string {
    const ziel = this.ziel;
    this.ziel = '/';
    return ziel;
  }
}
