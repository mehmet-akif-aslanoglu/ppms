import { Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { Observable } from 'rxjs';
import { jahrText, offenerBetrag, zahlbareJahre } from '../../core/beitraege';
import { formatDatum, parseDatum } from '../../core/datum';
import { heute } from '../../core/heute';
import {
  ARTEN,
  Berater,
  CASE_STATUS,
  Detail,
  GESCHLECHTER,
  Member,
  NeueBeratung,
  PAY_METHODS,
  Payment,
  Stammdaten,
  TOPICS,
} from '../../core/models';
import { AuthService, MemberService } from '../../core/services';
import { formatBetragFeld, parseBetrag } from '../../core/zahlen';
import { TPipe } from '../../i18n/pipes';
import { DialogRahmen } from '../../shared/dialoge';
import { Laenderwahl } from '../../shared/laenderwahl';
import {
  betragGueltig,
  datumBisHeute,
  hoechstensOffen,
  kontaktGueltig,
  pflicht,
} from '../../shared/pruefungen';
import { speicherer } from '../../shared/speicherer';
import { Sprachwahl } from '../../shared/sprachwahl';
import { Textfeld } from '../../shared/textfeld';
import { stammdatenFelder } from './stammdaten';

/**
 * Die Detailseite gibt jedem Dialog mit, wie gespeichert wird. Der Dialog schließt erst, wenn das
 * gelungen ist, sonst bleibt er mit den Eingaben offen.
 */
export interface Speichern<T> {
  speichern: (werte: T) => Observable<unknown>;
}

@Component({
  selector: 'app-beratung-dialog',
  imports: [ReactiveFormsModule, DialogRahmen, TPipe],
  template: `
    <app-dialog-rahmen titel="Beratung erfassen" (speichern)="speichern()">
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
          <select id="berater" class="eingabe" formControlName="beraterId">
            @for (person of berater(); track person.id) {
              <option [value]="person.id">{{ person.name }}</option>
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
  private readonly ref = inject(DialogRef);
  private readonly daten = inject<Speichern<NeueBeratung>>(DIALOG_DATA);
  private readonly ich = inject(AuthService).sitzung()?.id ?? '';
  private readonly einmal = speicherer();

  protected readonly themen = TOPICS;
  protected readonly arten = ARTEN;
  protected readonly berater = signal<Berater[]>([]);
  protected readonly alleStatus = CASE_STATUS;

  protected readonly form = inject(NonNullableFormBuilder).group<NeueBeratung>({
    topic: 'Steuerausgleich',
    art: 'Formular ausfüllen',
    beraterId: this.ich,
    note: '',
    status: 'In Bearbeitung',
  });

  constructor() {
    inject(MemberService)
      .berater()
      .pipe(takeUntilDestroyed())
      .subscribe((alle) => {
        this.berater.set(alle);
        // Vorgewählt ist man selbst. Steht man nicht in der Liste, die erste Person.
        if (!alle.some((b) => b.id === this.ich)) {
          this.form.controls.beraterId.setValue(alle[0]?.id ?? '');
        }
      });
  }

  protected speichern(): void {
    this.einmal(
      () => this.daten.speichern(this.form.getRawValue()),
      () => this.ref.close(),
    );
  }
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
            @for (jahr of jahre(); track jahr) {
              <option [ngValue]="jahr">{{ jahrText(jahr) }}</option>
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
  private readonly ref = inject(DialogRef);
  private readonly daten = inject<Speichern<Payment> & { member: Member; zahlungen: Payment[] }>(
    DIALOG_DATA,
  );
  private readonly einmal = speicherer();
  /** Nicht ganz bezahlte Jahre und danach das nächste, das erste ist vorbelegt. */
  protected readonly jahre = signal(zahlbareJahre(this.daten.member));
  protected readonly jahrText = (jahr: number): string =>
    jahrText(this.daten.member, jahr, this.gezahltAm());
  /** Bei einer Zahlung im Dezember ist das nächste Jahr dabei, deshalb hängen die Jahre davon ab. */
  private readonly gezahltAm = signal(heute());
  protected readonly zahlungsarten = PAY_METHODS;

  protected readonly form = inject(NonNullableFormBuilder).group({
    jahr: this.jahre()[0],
    betrag: [
      this.vorschlag(this.jahre()[0]),
      [betragGueltig, hoechstensOffen((jahr) => offenerBetrag(this.daten.zahlungen, jahr))],
    ],
    datum: [heute(), datumBisHeute],
    art: PAY_METHODS[0],
  });

  constructor() {
    this.form.controls.jahr.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe((jahr) => this.form.controls.betrag.setValue(this.vorschlag(jahr)));
    this.form.controls.datum.valueChanges.pipe(takeUntilDestroyed()).subscribe((text) => {
      const datum = parseDatum(text);
      if (!datum) return;
      this.gezahltAm.set(formatDatum(datum));
      this.jahre.set(zahlbareJahre(this.daten.member, this.gezahltAm()));
      const { jahr } = this.form.controls;
      if (!this.jahre().includes(jahr.value)) jahr.setValue(this.jahre()[0]);
    });
  }

  /** Was noch offen ist. Ist der Beitrag nicht bekannt, der frühere von 20 €. */
  private vorschlag(jahr: number): string {
    return formatBetragFeld(offenerBetrag(this.daten.zahlungen, jahr) ?? 20);
  }

  protected speichern(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    const werte = this.form.getRawValue();
    const zahlung = { ...werte, betrag: parseBetrag(werte.betrag)! };
    this.einmal(
      () => this.daten.speichern(zahlung),
      () => this.ref.close(),
    );
  }
}

@Component({
  selector: 'app-stammdaten-dialog',
  imports: [ReactiveFormsModule, DialogRahmen, Textfeld, Laenderwahl, Sprachwahl, TPipe],
  template: `
    <app-dialog-rahmen titel="Stammdaten bearbeiten" (speichern)="speichern()">
      <div class="feld-raster">
        @for (f of felder; track f.name) {
          @switch (f.name) {
            @case ('geschlecht') {
              <div class="feld">
                <label for="geschlecht">{{ f.label | t }}</label>
                <select id="geschlecht" class="eingabe" [formControl]="form.controls.geschlecht">
                  <option value="">{{ 'Keine Angabe' | t }}</option>
                  @for (g of geschlechter; track g) {
                    <option [value]="g">{{ g | t }}</option>
                  }
                </select>
              </div>
            }
            @case ('staatsangehoerigkeit') {
              <app-laenderwahl
                [label]="f.label"
                [zusatz]="['', 'Staatenlos']"
                [control]="form.controls.staatsangehoerigkeit"
              />
            }
            @case ('herkunft') {
              <app-laenderwahl
                [label]="f.label"
                [zusatz]="['']"
                [control]="form.controls.herkunft"
              />
            }
            @case ('sprache') {
              <app-sprachwahl class="breit" [control]="form.controls.sprache" />
            }
            @default {
              <app-textfeld
                [class.breit]="langeFelder.includes(f.name)"
                [label]="f.label"
                [art]="arten[f.name] ?? 'text'"
                [hoechstens]="f.name.startsWith('dienstgeber') ? 200 : undefined"
                [control]="form.controls[f.name]"
              />
            }
          }
        }
      </div>
    </app-dialog-rahmen>
  `,
})
export class StammdatenDialog {
  private readonly ref = inject(DialogRef);
  private readonly daten = inject<Speichern<Stammdaten> & { detail: Detail }>(DIALOG_DATA);
  private readonly detail = this.daten.detail;
  private readonly einmal = speicherer();
  protected readonly felder = stammdatenFelder(this.detail);
  protected readonly geschlechter = GESCHLECHTER;
  /** Am Handy kommt so die passende Tastatur. */
  protected readonly arten: Partial<Record<keyof Stammdaten, 'tel' | 'email'>> = {
    mobil: 'tel',
    festnetz: 'tel',
    arbeit: 'tel',
    email: 'email',
    dienstgeberTelefon: 'tel',
  };
  /** Bekommen die ganze Dialogbreite, damit der Inhalt lesbar bleibt. */
  protected readonly langeFelder: string[] = ['adresse', 'dienstgeber', 'dienstgeberAdresse'];

  private readonly fb = inject(NonNullableFormBuilder);
  protected readonly form = this.fb.group({
    titel: this.detail.titel,
    geschlecht: this.fb.control<Stammdaten['geschlecht']>(this.detail.geschlecht),
    staatsangehoerigkeit: this.detail.staatsangehoerigkeit,
    herkunft: this.detail.herkunft,
    adresse: this.detail.adresse,
    mobil: [this.detail.mobil, kontaktGueltig('Mobil', this.detail.mobil)],
    festnetz: [this.detail.festnetz, kontaktGueltig('Festnetz', this.detail.festnetz)],
    arbeit: [this.detail.arbeit, kontaktGueltig('Arbeit', this.detail.arbeit)],
    email: [this.detail.email, kontaktGueltig('E-Mail', this.detail.email)],
    sprache: this.detail.sprache,
    dienstgeber: this.detail.dienstgeber,
    dienstgeberAdresse: this.detail.dienstgeberAdresse,
    dienstgeberTelefon: [
      this.detail.dienstgeberTelefon,
      kontaktGueltig('Arbeit', this.detail.dienstgeberTelefon),
    ],
    partner: this.detail.partner,
    kinder: this.detail.kinder,
  });

  protected speichern(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    this.einmal(
      () => this.daten.speichern(this.form.getRawValue()),
      () => this.ref.close(),
    );
  }
}

/** Was der Dialog für Notizen und Sperrliste braucht. */
export interface EintragDaten extends Speichern<string> {
  titel: string;
  /** Die Beschriftung des Feldes. */
  label: string;
  /** Beim Bearbeiten der bisherige Text. */
  text?: string;
}

/** Legt eine Notiz oder einen Eintrag der Sperrliste an oder ändert den Text. */
@Component({
  selector: 'app-eintrag-dialog',
  imports: [ReactiveFormsModule, DialogRahmen, TPipe],
  template: `
    <app-dialog-rahmen [titel]="daten.titel" (speichern)="speichern()">
      <div class="feld">
        <label for="eintrag-text">{{ daten.label | t }}</label>
        <textarea
          id="eintrag-text"
          class="eingabe"
          maxlength="2000"
          [formControl]="text"
          [attr.aria-invalid]="text.touched && text.invalid"
          [attr.aria-describedby]="text.touched && text.invalid ? 'eintrag-fehler' : null"
        ></textarea>
        @if (text.touched && text.invalid) {
          <p class="feld-fehler" id="eintrag-fehler">{{ 'Bitte ausfüllen' | t }}</p>
        }
      </div>
    </app-dialog-rahmen>
  `,
})
export class EintragDialog {
  private readonly ref = inject(DialogRef);
  protected readonly daten = inject<EintragDaten>(DIALOG_DATA);
  private readonly einmal = speicherer();

  protected readonly text = inject(NonNullableFormBuilder).control(this.daten.text ?? '', pflicht);

  protected speichern(): void {
    this.text.markAsTouched();
    if (this.text.invalid) return;
    this.einmal(
      () => this.daten.speichern(this.text.value),
      () => this.ref.close(),
    );
  }
}
