import { Component, inject } from '@angular/core';
import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { FormControl, ValidatorFn } from '@angular/forms';
import { Observable } from 'rxjs';
import { DialogRahmen } from './dialoge';
import { fehler, pflicht } from './pruefungen';
import { speicherer } from './speicherer';
import { Textfeld } from './textfeld';

const ohneStriche: ValidatorFn = ({ value }) =>
  /[/\\\p{Cc}]/u.test(value) ? fehler('Ohne / und \\ bitte') : null;

export interface NameDialogDaten {
  titel: string;
  /** Bei Dateien ohne Endung, die bleibt gleich. */
  name: string;
  hoechstens: number;
  speichere: (name: string) => Observable<unknown>;
}

/** Neuer Ordner oder Umbenennen. Schließt mit true, wenn gespeichert wurde. */
@Component({
  selector: 'app-name-dialog',
  imports: [DialogRahmen, Textfeld],
  template: `
    <app-dialog-rahmen [titel]="daten.titel" (speichern)="speichern()">
      <app-textfeld label="Neuer Name" [control]="name" [hoechstens]="daten.hoechstens" />
    </app-dialog-rahmen>
  `,
})
export class NameDialog {
  private readonly ref = inject<DialogRef<boolean>>(DialogRef);
  protected readonly daten = inject<NameDialogDaten>(DIALOG_DATA);
  protected readonly name = new FormControl(this.daten.name, {
    nonNullable: true,
    validators: [pflicht, ohneStriche],
  });
  private readonly einmal = speicherer();

  protected speichern(): void {
    this.name.markAsTouched();
    if (this.name.invalid) return;
    this.einmal(
      () => this.daten.speichere(this.name.value.trim()),
      () => this.ref.close(true),
    );
  }
}
