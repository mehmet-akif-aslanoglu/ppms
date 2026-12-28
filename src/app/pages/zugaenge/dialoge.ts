import { Component, inject } from '@angular/core';
import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { Observable } from 'rxjs';
import { NeuerZugang, ROLLEN, Zugang } from '../../core/models';
import { TPipe } from '../../i18n/pipes';
import { DialogRahmen } from '../../shared/dialoge';
import { pflicht } from '../../shared/pruefungen';
import { speicherer } from '../../shared/speicherer';
import { Textfeld } from '../../shared/textfeld';
import { einKontakt, passwortLang } from './pruefungen';

export interface ZugangDaten {
  /** Fehlt bei einem neuen Zugang. */
  zugang?: Zugang;
  speichern: (werte: NeuerZugang) => Observable<unknown>;
}

/** Legt einen Zugang an oder ändert Name, Benutzername, Rolle und Kontakt. */
@Component({
  selector: 'app-zugang-dialog',
  imports: [ReactiveFormsModule, DialogRahmen, Textfeld, TPipe],
  template: `
    <app-dialog-rahmen
      [titel]="neu ? 'Neuer Zugang' : 'Zugang bearbeiten'"
      [speichert]="einmal.laeuft()"
      (speichern)="speichern()"
    >
      <div class="feld-raster" [formGroup]="form">
        <app-textfeld label="Vorname" [hoechstens]="100" [control]="form.controls.vorname" />
        <app-textfeld label="Nachname" [hoechstens]="100" [control]="form.controls.nachname" />
        <app-textfeld
          class="breit"
          label="Benutzername"
          [hoechstens]="50"
          [control]="form.controls.benutzername"
        />
        <div class="breit">
          <app-textfeld
            label="E-Mail"
            art="email"
            [hoechstens]="200"
            [control]="form.controls.email"
          />
          <p class="klein">
            {{ 'Damit ist beim Anmelden ein Code nötig, sobald der Versand eingerichtet ist.' | t }}
          </p>
        </div>
        <app-textfeld
          class="breit"
          label="Telefon"
          art="tel"
          [hoechstens]="200"
          [control]="form.controls.telefon"
        />
        <div class="feld breit">
          <label for="rolle">{{ 'Rolle' | t }}</label>
          <select id="rolle" class="eingabe" formControlName="rolle">
            @for (rolle of rollen; track rolle) {
              <option [value]="rolle">{{ rolle | t }}</option>
            }
          </select>
        </div>
        <div class="feld breit">
          <label class="haken">
            <input type="checkbox" formControlName="imDienstplan" />
            {{ 'Im Dienstplan' | t }}
          </label>
          <p class="klein">
            {{
              'Ohne Häkchen: keine Dienste, Termine und Beratungen. Aufgaben und Nachrichten schon.'
                | t
            }}
          </p>
        </div>
        @if (neu) {
          <app-textfeld
            class="breit"
            label="Passwort"
            art="passwort"
            autocomplete="new-password"
            hinweis="Mindestens 8 Zeichen"
            [hoechstens]="200"
            [control]="form.controls.passwort"
          />
        }
      </div>
    </app-dialog-rahmen>
  `,
  styles: `
    .haken {
      display: flex;
      align-items: center;
      gap: 12px;
      min-height: 44px;
      cursor: pointer;
    }
    .haken input {
      width: 24px;
      height: 24px;
      margin: 0;
      accent-color: var(--accent);
    }
  `,
})
export class ZugangDialog {
  private readonly ref = inject(DialogRef);
  private readonly daten = inject<ZugangDaten>(DIALOG_DATA);
  protected readonly einmal = speicherer();
  protected readonly neu = !this.daten.zugang;
  protected readonly rollen = ROLLEN;

  protected readonly form = inject(NonNullableFormBuilder).group({
    vorname: [this.daten.zugang?.vorname ?? '', pflicht],
    nachname: [this.daten.zugang?.nachname ?? '', pflicht],
    benutzername: [this.daten.zugang?.benutzername ?? '', pflicht],
    rolle: this.daten.zugang?.rolle ?? ROLLEN[0],
    email: [this.daten.zugang?.email ?? '', einKontakt('E-Mail')],
    telefon: [this.daten.zugang?.telefon ?? '', einKontakt('Mobil')],
    imDienstplan: this.daten.zugang?.imDienstplan ?? true,
    // Ein bestehendes Passwort ändert man mit „Neues Passwort setzen“.
    passwort: ['', this.daten.zugang ? [] : passwortLang],
  });

  protected speichern(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    const werte = this.form.getRawValue();
    const fertig = {
      ...werte,
      // Der Server schreibt ihn klein, hier zählt das beim Vergleich mit dem bisherigen.
      benutzername: werte.benutzername.trim().toLowerCase(),
      email: werte.email.trim(),
      telefon: werte.telefon.trim(),
    };
    this.einmal(
      () => this.daten.speichern(fertig),
      () => this.ref.close(),
    );
  }
}

export interface PasswortDaten {
  name: string;
  speichern: (passwort: string) => Observable<unknown>;
}

@Component({
  selector: 'app-neues-passwort-dialog',
  imports: [DialogRahmen, Textfeld],
  template: `
    <app-dialog-rahmen
      titel="Neues Passwort setzen"
      [speichert]="einmal.laeuft()"
      (speichern)="speichern()"
    >
      <p>
        <strong>{{ name }}</strong>
      </p>
      <app-textfeld
        label="Neues Passwort"
        art="passwort"
        autocomplete="new-password"
        hinweis="Mindestens 8 Zeichen"
        [hoechstens]="200"
        [control]="passwort"
      />
    </app-dialog-rahmen>
  `,
})
export class NeuesPasswortDialog {
  private readonly ref = inject(DialogRef);
  private readonly daten = inject<PasswortDaten>(DIALOG_DATA);
  protected readonly einmal = speicherer();
  protected readonly name = this.daten.name;
  protected readonly passwort = inject(NonNullableFormBuilder).control('', passwortLang);

  protected speichern(): void {
    this.passwort.markAsTouched();
    if (this.passwort.invalid) return;
    this.einmal(
      () => this.daten.speichern(this.passwort.value),
      () => this.ref.close(),
    );
  }
}
