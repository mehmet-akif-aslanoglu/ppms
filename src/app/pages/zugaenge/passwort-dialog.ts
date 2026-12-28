import { Component, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DialogRef } from '@angular/cdk/dialog';
import { NonNullableFormBuilder, ReactiveFormsModule, ValidatorFn } from '@angular/forms';
import { ZugangService } from '../../core/services';
import { DialogRahmen } from '../../shared/dialoge';
import { MeldungService } from '../../shared/meldung';
import { fehler, pflicht } from '../../shared/pruefungen';
import { speicherer } from '../../shared/speicherer';
import { Textfeld } from '../../shared/textfeld';
import { passwortLang } from './pruefungen';

/** Vergleicht mit dem Feld „neu“ im selben Formular. */
const wieOben: ValidatorFn = (control) =>
  control.value === control.parent?.get('neu')?.value
    ? null
    : fehler('Die Passwörter stimmen nicht überein');

/** Das eigene Passwort ändern. Stimmt das bisherige nicht, bleibt der Dialog offen. */
@Component({
  selector: 'app-passwort-dialog',
  imports: [ReactiveFormsModule, DialogRahmen, Textfeld],
  template: `
    <app-dialog-rahmen
      titel="Passwort ändern"
      [speichert]="einmal.laeuft()"
      (speichern)="speichern()"
    >
      <app-textfeld
        label="Bisheriges Passwort"
        art="passwort"
        autocomplete="current-password"
        [control]="form.controls.bisher"
      />
      <app-textfeld
        label="Neues Passwort"
        art="passwort"
        autocomplete="new-password"
        hinweis="Mindestens 8 Zeichen"
        [hoechstens]="200"
        [control]="form.controls.neu"
      />
      <app-textfeld
        label="Neues Passwort wiederholen"
        art="passwort"
        autocomplete="new-password"
        [hoechstens]="200"
        [control]="form.controls.wiederholt"
      />
    </app-dialog-rahmen>
  `,
})
export class PasswortDialog {
  private readonly ref = inject(DialogRef);
  private readonly zugaenge = inject(ZugangService);
  private readonly meldung = inject(MeldungService);
  protected readonly einmal = speicherer();

  protected readonly form = inject(NonNullableFormBuilder).group({
    bisher: ['', pflicht],
    neu: ['', passwortLang],
    wiederholt: ['', wieOben],
  });

  constructor() {
    const { neu, wiederholt } = this.form.controls;
    neu.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe(() => wiederholt.updateValueAndValidity());
  }

  protected speichern(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    const { bisher, neu } = this.form.getRawValue();
    this.einmal(
      () => this.zugaenge.eigenesPasswortAendern(bisher, neu),
      () => {
        this.meldung.zeige('Passwort geändert');
        this.ref.close();
      },
    );
  }
}
