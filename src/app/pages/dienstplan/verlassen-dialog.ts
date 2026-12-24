import { Component, inject } from '@angular/core';
import { DialogRef } from '@angular/cdk/dialog';
import { TPipe } from '../../i18n/pipes';
import { DialogRahmen } from '../../shared/dialoge';

/** Ohne Ergebnis wurde abgebrochen, dann bleibt man auf der Seite. */
export type VerlassenErgebnis = 'speichern' | 'zuruecknehmen';

/** Fragt vor dem Verlassen des Dienstplans, was mit den ungespeicherten Änderungen passieren soll. */
@Component({
  selector: 'app-verlassen-dialog',
  imports: [DialogRahmen, TPipe],
  template: `
    <app-dialog-rahmen
      titel="Dienstplan nicht gespeichert"
      knopf="Änderungen speichern"
      (speichern)="ref.close('speichern')"
    >
      <p>{{ 'Bitte zuerst die Änderungen speichern oder zurücknehmen.' | t }}</p>
      <button type="button" class="knopf" zusatzknopf (click)="ref.close('zuruecknehmen')">
        {{ 'Zurücknehmen' | t }}
      </button>
    </app-dialog-rahmen>
  `,
})
export class VerlassenDialog {
  protected readonly ref = inject<DialogRef<VerlassenErgebnis>>(DialogRef);
}
