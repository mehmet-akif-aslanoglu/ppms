import { Component, inject } from '@angular/core';
import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { heute } from '../../core/heute';
import {
  ARTEN,
  BERATER,
  CASE_STATUS,
  Detail,
  NeueBeratung,
  PAY_METHODS,
  Payment,
  Stammdaten,
  TOPICS,
} from '../../core/models';
import { AuthService } from '../../core/services';
import { parseBetrag } from '../../core/zahlen';
import { TPipe } from '../../i18n/pipes';
import { DialogRahmen } from '../../shared/dialoge';
import { betragGueltig, datumBisHeute } from '../../shared/pruefungen';
import { Textfeld } from '../../shared/textfeld';
import { stammdatenFelder } from './stammdaten';

/** Jeder Dialog schließt mit den eingegebenen Werten, gespeichert wird in der Detailseite. */

@Component({
  selector: 'app-beratung-dialog',
  imports: [ReactiveFormsModule, DialogRahmen, TPipe],
  template: `
    <app-dialog-rahmen titel="Beratung erfassen" (speichern)="ref.close(form.getRawValue())">
      <div class="feld-raster" [formGroup]="form">
        <div class="feld breit">
          <label for="thema">{{ 'Thema' | t }}</label>
          <select id="thema" class="eingabe" formControlName="topic">
            @for (thema of themen; track thema.name) {
              <option [value]="thema.name">{{ thema.name | t }}</option>
            }
          </select>
        </div>
        <div class="feld">
          <label for="art">{{ 'Art' | t }}</label>
          <select id="art" class="eingabe" formControlName="art">
            @for (art of arten; track art) {
              <option [value]="art">{{ art | t }}</option>
            }
          </select>
        </div>
        <div class="feld">
          <label for="berater">{{ 'Berater:in' | t }}</label>
          <select id="berater" class="eingabe" formControlName="berater">
            @for (name of berater; track name) {
              <option [value]="name">{{ name }}</option>
            }
          </select>
        </div>
        <div class="feld breit">
          <label for="notiz">{{ 'Notiz' | t }}</label>
          <textarea id="notiz" class="eingabe" formControlName="note"></textarea>
        </div>
        <fieldset class="feld breit">
          <legend>{{ 'Status' | t }}</legend>
          <div class="segment">
            @for (status of alleStatus; track status) {
              <label>
                <input type="radio" formControlName="status" [value]="status" />
                <span>{{ status | t }}</span>
              </label>
            }
          </div>
        </fieldset>
      </div>
    </app-dialog-rahmen>
  `,
})
export class BeratungDialog {
  protected readonly ref = inject<DialogRef<NeueBeratung>>(DialogRef);
  private readonly ich = inject(AuthService).sitzung()?.name ?? '';

  protected readonly themen = TOPICS;
  protected readonly arten = ARTEN;
  protected readonly berater = BERATER;
  protected readonly alleStatus = CASE_STATUS;

  protected readonly form = inject(NonNullableFormBuilder).group<NeueBeratung>({
    topic: 'Steuerausgleich',
    art: 'Formular ausfüllen',
    berater: BERATER.includes(this.ich) ? this.ich : BERATER[0],
    note: '',
    status: 'In Bearbeitung',
  });
}

@Component({
  selector: 'app-zahlung-dialog',
  imports: [ReactiveFormsModule, DialogRahmen, Textfeld, TPipe],
  template: `
    <app-dialog-rahmen titel="Zahlung erfassen" (speichern)="speichern()">
      <div class="feld-raster" [formGroup]="form">
        <div class="feld">
          <label for="jahr">{{ 'Beitragsjahr' | t }}</label>
          <select id="jahr" class="eingabe" formControlName="jahr">
            @for (jahr of jahre; track jahr) {
              <option [ngValue]="jahr">{{ jahr }}</option>
            }
          </select>
        </div>
        <app-textfeld label="Betrag" art="betrag" [control]="form.controls.betrag" />
        <app-textfeld class="breit" label="Datum" art="datum" [control]="form.controls.datum" />
        <fieldset class="feld breit">
          <legend>{{ 'Zahlungsart' | t }}</legend>
          <div class="segment">
            @for (art of zahlungsarten; track art) {
              <label>
                <input type="radio" formControlName="art" [value]="art" />
                <span>{{ art | t }}</span>
              </label>
            }
          </div>
        </fieldset>
      </div>
    </app-dialog-rahmen>
  `,
})
export class ZahlungDialog {
  private readonly ref = inject<DialogRef<Payment>>(DialogRef);
  /** Offene Jahre und danach das nächste, das erste ist vorbelegt. */
  protected readonly jahre = inject<number[]>(DIALOG_DATA);
  protected readonly zahlungsarten = PAY_METHODS;

  protected readonly form = inject(NonNullableFormBuilder).group({
    jahr: this.jahre[0],
    betrag: ['20,00', betragGueltig],
    datum: [heute(), datumBisHeute],
    art: PAY_METHODS[0],
  });

  protected speichern(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    const werte = this.form.getRawValue();
    this.ref.close({ ...werte, betrag: parseBetrag(werte.betrag)! });
  }
}

@Component({
  selector: 'app-stammdaten-dialog',
  imports: [DialogRahmen, Textfeld],
  template: `
    <app-dialog-rahmen titel="Stammdaten bearbeiten" (speichern)="ref.close(form.getRawValue())">
      <div class="feld-raster">
        @for (f of felder; track f.name) {
          <app-textfeld
            [class.breit]="langeFelder.includes(f.name)"
            [label]="f.label"
            [control]="form.controls[f.name]"
          />
        }
      </div>
    </app-dialog-rahmen>
  `,
})
export class StammdatenDialog {
  protected readonly ref = inject<DialogRef<Stammdaten>>(DialogRef);
  private readonly detail = inject<Detail>(DIALOG_DATA);
  protected readonly felder = stammdatenFelder(this.detail);
  /** Bekommen die ganze Dialogbreite, damit der Inhalt lesbar bleibt. */
  protected readonly langeFelder: string[] = ['adresse', 'sprache', 'arbeitgeber'];

  protected readonly form = inject(NonNullableFormBuilder).group<Stammdaten>({
    adresse: this.detail.adresse,
    mobil: this.detail.mobil,
    festnetz: this.detail.festnetz,
    arbeit: this.detail.arbeit,
    email: this.detail.email,
    sprache: this.detail.sprache,
    arbeitgeber: this.detail.arbeitgeber,
    partner: this.detail.partner,
    kinder: this.detail.kinder,
  });
}
