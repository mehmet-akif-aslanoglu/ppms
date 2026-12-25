import { Injectable, effect, inject } from '@angular/core';
import { NeuesMitglied, PayMethod } from '../../core/models';
import { AuthService } from '../../core/services';

/** Was in den Formularen von „Neues Mitglied“ steht. */
export interface Eingaben {
  stammdaten: Omit<NeuesMitglied, 'zahlung'> & { sprache: string };
  beitrag: { jahr: number; betrag: string; datum: string; art: PayMethod; spaeter: boolean };
}

export interface Stand {
  /** Wer es eingegeben hat. */
  von: string;
  eingaben: Eingaben;
  schritt: number;
  ortVonPlz: string;
  /** Angaben, bei denen „Trotzdem anlegen“ gewählt wurde. */
  nichtDoppelt: string;
}

/**
 * Die Eingaben eines verlassenen Formulars. Nur im Speicher, denn es sind Namen und SVN: nie in
 * localStorage, sessionStorage oder einer Adresse.
 */
@Injectable({ providedIn: 'root' })
export class Entwurf {
  wert: Stand | null = null;

  constructor() {
    const sitzung = inject(AuthService).sitzung;
    // Die nächste Person am selben Gerät darf die Eingaben nicht sehen.
    effect(() => {
      if (!sitzung()) this.wert = null;
    });
  }
}
