import { Component, inject } from '@angular/core';
import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { SatzPipe, TPipe } from '../../i18n/pipes';
import { DialogRahmen } from '../../shared/dialoge';

/** Ohne Ergebnis wurde abgebrochen, dann bleibt man auf der Seite. */
export type VerlassenErgebnis = 'speichern' | 'zuruecknehmen';

/** Fragt vor dem Verlassen des Dienstplans, was mit den ungespeicherten Änderungen passieren soll. */
@Component({
  selector: 'app-verlassen-dialog',
  imports: [DialogRahmen, SatzPipe, TPipe],
  template: `
    <app-dialog-rahmen titel="Dienstplan nicht gespeichert" (speichern)="ref.close('speichern')">
      <p>
        @if (tage === 1) {
          {{ 'Änderungen an 1 Tag sind noch nicht gespeichert.' | t }}
        } @else {
          {{ 'verlassenFrage' | satz: { n: tage } }}
        }
      </p>
      <button type="button" class="knopf" zusatzknopf (click)="ref.close('zuruecknehmen')">
        {{ 'Nicht speichern' | t }}
      </button>
    </app-dialog-rahmen>
  `,
})
export class VerlassenDialog {
  protected readonly ref = inject<DialogRef<VerlassenErgebnis>>(DialogRef);
  /** An so vielen Tagen ist etwas nicht gespeichert. */
  protected readonly tage = inject<number>(DIALOG_DATA);
}
