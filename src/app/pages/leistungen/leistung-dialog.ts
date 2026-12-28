import { Component, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { Observable, startWith } from 'rxjs';
import { LEISTUNGSGRUPPEN, Leistung, NeueLeistung, TOPICS } from '../../core/models';
import { DAUERN } from '../../core/termine';
import { SatzPipe, TPipe } from '../../i18n/pipes';
import { DialogRahmen } from '../../shared/dialoge';
import { pflicht } from '../../shared/pruefungen';
import { speicherer } from '../../shared/speicherer';
import { Textfeld } from '../../shared/textfeld';

export interface LeistungDialogDaten {
  /** null beim Anlegen. */
  leistung: Leistung | null;
  speichern: (werte: NeueLeistung) => Observable<unknown>;
}

/** Legt eine Leistung an oder ändert sie. Schließt erst, wenn das Speichern gelungen ist. */
@Component({
  selector: 'app-leistung-dialog',
  imports: [ReactiveFormsModule, DialogRahmen, Textfeld, TPipe, SatzPipe],
  template: `
    <app-dialog-rahmen
      [titel]="leistung ? 'Leistung bearbeiten' : 'Leistung anlegen'"
      [speichert]="einmal.laeuft()"
      (speichern)="speichern()"
    >
      <div class="feld-raster" [formGroup]="form">
        <app-textfeld
          class="breit"
          label="Bezeichnung"
          [control]="form.controls.name"
          [hoechstens]="200"
        />
        <div class="feld breit">
          <label for="gruppe">{{ 'Gruppe' | t }}</label>
          <select id="gruppe" class="eingabe" formControlName="gruppe">
            @for (gruppe of gruppen; track gruppe) {
              <option [value]="gruppe">{{ gruppe | t }}</option>
            }
          </select>
        </div>
        <div class="feld">
          <label for="thema">{{ 'Thema' | t }}</label>
          <select id="thema" class="eingabe" formControlName="topic">
            @for (thema of themen; track thema.name) {
              <option [value]="thema.name">{{ thema.name | t }}</option>
            }
          </select>
        </div>
        <div class="feld">
          <label for="dauer">{{ 'Dauer' | t }}</label>
          <select id="dauer" class="eingabe" formControlName="dauer">
            @for (n of dauern; track n) {
              <option [ngValue]="n">{{ 'minuten' | satz: { n } }}</option>
            }
          </select>
        </div>
        <fieldset class="feld breit">
          <legend>{{ 'Für neue Termine' | t }}</legend>
          <div class="segment">
            <label>
              <input type="radio" name="aktiv" formControlName="aktiv" [value]="true" />
              <span>{{ 'Auswählbar' | t }}</span>
            </label>
            <label>
              <input type="radio" name="aktiv" formControlName="aktiv" [value]="false" />
              <span>{{ 'Ausgeblendet' | t }}</span>
            </label>
          </div>
        </fieldset>
        <fieldset class="feld breit" [class.gesperrt]="form.controls.online.disabled">
          <legend>{{ 'Online-Buchung' | t }}</legend>
          <div class="segment">
            <label>
              <input type="radio" name="online" formControlName="online" [value]="true" />
              <span>{{ 'Online buchbar' | t }}</span>
            </label>
            <label>
              <input type="radio" name="online" formControlName="online" [value]="false" />
              <span>{{ 'Nur intern' | t }}</span>
            </label>
          </div>
        </fieldset>
      </div>
    </app-dialog-rahmen>
  `,
  styles: `
    .gesperrt {
      opacity: 0.6;
    }
    .gesperrt input {
      cursor: default;
    }
  `,
})
export class LeistungDialog {
  private readonly ref = inject(DialogRef);
  private readonly daten = inject<LeistungDialogDaten>(DIALOG_DATA);
  protected readonly leistung = this.daten.leistung;
  protected readonly einmal = speicherer();

  protected readonly gruppen = LEISTUNGSGRUPPEN;
  protected readonly themen = TOPICS;
  protected readonly dauern = DAUERN;

  protected readonly form = inject(NonNullableFormBuilder).group({
    name: [this.leistung?.name ?? '', pflicht],
    gruppe: this.leistung?.gruppe ?? LEISTUNGSGRUPPEN[0],
    online: this.leistung?.online ?? false,
    topic: this.leistung?.topic ?? TOPICS[0].name,
    dauer: this.leistung?.dauer ?? 30,
    aktiv: this.leistung?.aktiv ?? true,
  });

  constructor() {
    const { aktiv, online } = this.form.controls;
    // Ausgeblendetes ist auch online nicht buchbar. Der Wert bleibt für später stehen.
    aktiv.valueChanges
      .pipe(startWith(aktiv.value), takeUntilDestroyed())
      .subscribe((ja) => (ja ? online.enable() : online.disable()));
  }

  protected speichern(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    // Mit dem gesperrten Feld, in `value` fehlt es.
    const werte = this.form.getRawValue();
    this.einmal(
      () => this.daten.speichern({ ...werte, name: werte.name.trim() }),
      () => this.ref.close(),
    );
  }
}
