import { inject, Injectable } from '@angular/core';
import { Dialog } from '@angular/cdk/dialog';
import { SpracheService } from '../i18n/sprache.service';
import { DIALOG } from '../shared/dialoge';
import { MenueZustand } from './menue-zustand';
import { SucheDialog } from './suche-dialog';

/** Öffnet die Mitgliedersuche: aus dem Seitenmenü, der oberen Leiste oder mit Strg+K. */
@Injectable({ providedIn: 'root' })
export class SucheService {
  private readonly dialog = inject(Dialog);
  private readonly sprache = inject(SpracheService);
  private readonly menue = inject(MenueZustand);

  oeffne(): void {
    // Über einem offenen Dialog nicht, sonst ginge beim Wechsel zum Treffer die Eingabe verloren.
    if (this.dialog.openDialogs.length > 0) return;
    const menueKnopf = this.menue.schliesse(false);
    this.dialog.open(SucheDialog, {
      ...DIALOG,
      restoreFocus: menueKnopf ?? DIALOG.restoreFocus,
      panelClass: ['dialog-fenster', 'oben'],
      ariaLabel: this.sprache.t('Mitglied suchen'),
    });
  }
}
