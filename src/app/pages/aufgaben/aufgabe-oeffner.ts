import { Injectable, inject } from '@angular/core';
import { Dialog } from '@angular/cdk/dialog';
import { firstValueFrom } from 'rxjs';
import { Aufgabe } from '../../core/models';
import { SpracheService } from '../../i18n/sprache.service';
import { DIALOG } from '../../shared/dialoge';

export interface AufgabeDialogDaten {
  /** Gesetzt beim Bearbeiten. */
  aufgabe?: Aufgabe;
  /** Schon getippter Text beim Anlegen. */
  text?: string;
}

/** Lädt den Dialog erst beim Klick, damit die Startseite klein bleibt. */
@Injectable({ providedIn: 'root' })
export class AufgabeOeffner {
  private readonly dialog = inject(Dialog);
  private readonly sprache = inject(SpracheService);
  /** Solange der Dialog lädt oder offen ist. Ein Doppelklick würde ihn sonst zweimal öffnen. */
  private offen = false;

  /** true, wenn gespeichert wurde. */
  async oeffne(daten: AufgabeDialogDaten): Promise<boolean> {
    if (this.offen) return false;
    this.offen = true;
    try {
      const { AufgabeDialog } = await import('./aufgabe-dialog');
      const titel = daten.aufgabe ? 'Aufgabe bearbeiten' : 'Aufgabe anlegen';
      const ref = this.dialog.open<boolean>(AufgabeDialog, {
        ...DIALOG,
        data: daten,
        ariaLabel: this.sprache.t(titel),
      });
      return !!(await firstValueFrom(ref.closed));
    } finally {
      this.offen = false;
    }
  }
}
