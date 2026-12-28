import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { Observable, map } from 'rxjs';
import {
  jahrText,
  nurEinJahr,
  offenerBetrag,
  vorgewaehltesJahr,
  zahlbareJahre,
} from '../../core/beitraege';
import { formatDatum, jahrVon, parseDatum } from '../../core/datum';
import { heute } from '../../core/heute';
import {
  ARTEN,
  Beratung,
  Berater,
  CASE_STATUS,
  Detail,
  GESCHLECHTER,
  Member,
  NeueBeratung,
  PAY_METHODS,
  Payment,
  Personenangaben,
  Stammdaten,
  StammdatenAenderung,
  TOPICS,
  nurImDienstplan,
} from '../../core/models';
import { AuthService, MemberService } from '../../core/services';
import { formatBetrag, formatBetragFeld, parseBetrag } from '../../core/zahlen';
import { SatzPipe, TPipe } from '../../i18n/pipes';
import { SpracheService } from '../../i18n/sprache.service';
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
    <app-dialog-rahmen
      titel="Beratung erfassen"
      [speichert]="einmal.laeuft()"
      (speichern)="speichern()"
    >
      <div class="feld-raster" [formGroup]="form">
        <div class="feld breit">
          <label for="thema">{{ 'Thema' | t }}</label>
          <select
            id="thema"
            class="eingabe"
            formControlName="topic"
            aria-required="true"
            [attr.aria-invalid]="fehlt('topic') ? true : null"
            [attr.aria-describedby]="fehlt('topic') ? 'thema-fehler' : null"
          >
            <option value="" disabled>{{ 'Bitte wählen' | t }}</option>
            @for (thema of themen; track thema.name) {
              <option [value]="thema.name">{{ thema.name | t }}</option>
            }
          </select>
          @if (fehlt('topic')) {
            <p class="feld-fehler" id="thema-fehler" role="alert">{{ 'Bitte wählen' | t }}</p>
          }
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
          <select
            id="berater"
            class="eingabe"
            formControlName="beraterId"
            aria-required="true"
            [attr.aria-invalid]="fehlt('beraterId') ? true : null"
            [attr.aria-describedby]="fehlt('beraterId') ? 'berater-fehler' : null"
          >
            <option value="" disabled>{{ 'Bitte wählen' | t }}</option>
            @for (person of berater(); track person.id) {
              <option [value]="person.id">{{ person.name }}</option>
            }
          </select>
          @if (fehlt('beraterId')) {
            <p class="feld-fehler" id="berater-fehler" role="alert">{{ 'Bitte wählen' | t }}</p>
          }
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
                <input type="radio" name="status" formControlName="status" [value]="status" />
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
  protected readonly einmal = speicherer();

  protected readonly themen = TOPICS;
  protected readonly arten = ARTEN;
  protected readonly berater = signal<Berater[]>([]);
  protected readonly alleStatus = CASE_STATUS;

  protected readonly form = inject(NonNullableFormBuilder).group({
    // Nicht vorausgewählt: Später lässt sich das Thema nicht mehr ändern.
    topic: ['' as NeueBeratung['topic'] | '', pflicht],
    art: 'Formular ausfüllen' as NeueBeratung['art'],
    beraterId: [this.ich, pflicht],
    note: '',
    status: 'In Bearbeitung' as NeueBeratung['status'],
  });

  constructor() {
    inject(MemberService)
      .berater()
      .pipe(map(nurImDienstplan), takeUntilDestroyed())
      .subscribe((alle) => {
        this.berater.set(alle);
        // Vorgewählt ist man selbst. Wer nicht berät, muss jemanden auswählen.
        if (!alle.some((b) => b.id === this.ich)) {
          this.form.controls.beraterId.setValue('');
        }
      });
  }

  protected fehlt(feld: 'topic' | 'beraterId'): boolean {
    const { touched, invalid } = this.form.controls[feld];
    return touched && invalid;
  }

  protected speichern(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    this.einmal(
      () => this.daten.speichern(this.form.getRawValue() as NeueBeratung),
      () => this.ref.close(),
    );
  }
}

/** Ein einziger Text, für eine Notiz oder den Grund auf der Sperrliste. */
@Component({
  selector: 'app-eintrag-dialog',
  imports: [ReactiveFormsModule, DialogRahmen, TPipe],
  template: `
    <app-dialog-rahmen
      [titel]="daten.titel"
      [speichert]="einmal.laeuft()"
      (speichern)="speichern()"
    >
      <div class="feld">
        <label for="eintrag">{{ daten.label | t }} <span aria-hidden="true">*</span></label>
        <textarea
          id="eintrag"
          class="eingabe"
          maxlength="2000"
          aria-required="true"
          [formControl]="text"
          [attr.aria-invalid]="text.touched && text.invalid ? true : null"
          [attr.aria-describedby]="text.touched && text.invalid ? 'eintrag-fehler' : null"
        ></textarea>
        @if (text.touched && text.invalid) {
          <p class="feld-fehler" id="eintrag-fehler" role="alert">{{ 'Bitte ausfüllen' | t }}</p>
        }
      </div>
    </app-dialog-rahmen>
  `,
})
export class EintragDialog {
  private readonly ref = inject(DialogRef);
  protected readonly daten = inject<
    Speichern<string> & { titel: string; label: string; text?: string }
  >(DIALOG_DATA);
  protected readonly einmal = speicherer();
  protected readonly text = inject(NonNullableFormBuilder).control(this.daten.text ?? '', pflicht);

  protected speichern(): void {
    this.text.markAsTouched();
    if (this.text.invalid) return;
    this.einmal(
      () => this.daten.speichern(this.text.value.trim()),
      () => this.ref.close(),
    );
  }
}

@Component({
  selector: 'app-zahlung-dialog',
  imports: [ReactiveFormsModule, DialogRahmen, Textfeld, TPipe, SatzPipe],
  template: `
    <app-dialog-rahmen
      titel="Zahlung erfassen"
      [speichert]="einmal.laeuft()"
      (speichern)="speichern()"
    >
      <div class="feld-raster" [formGroup]="form">
        <div class="feld breit">
          <label for="jahr">{{ 'Beitragsjahr' | t }}</label>
          <select id="jahr" class="eingabe" formControlName="jahr">
            @for (jahr of jahre(); track jahr) {
              <option [ngValue]="jahr">{{ jahrMitRest(jahr) }}</option>
            }
          </select>
        </div>
        <app-textfeld label="Betrag in €" art="betrag" [control]="form.controls.betrag" />
        <app-textfeld label="Datum" art="datum" [control]="form.controls.datum" />
        @let jahr = form.controls.jahr.value;
        @if (jahr === nurEinJahr()) {
          <p class="klein breit" role="status">
            {{ 'dezemberNachBeratung' | satz: { jahr, naechstes: jahr + 1 } }}
          </p>
        }
        <fieldset class="feld breit">
          <legend>{{ 'Zahlungsart' | t }}</legend>
          <div class="segment">
            @for (art of zahlungsarten; track art) {
              <label>
                <input type="radio" name="art" formControlName="art" [value]="art" />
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
  private readonly daten = inject<
    Speichern<Payment> & {
      member: Member & { beratungen: Beratung[] };
      zahlungen: Payment[];
    }
  >(DIALOG_DATA);
  protected readonly einmal = speicherer();
  private readonly sprache = inject(SpracheService);
  private readonly beitraege = { ...this.daten.member, zahlungen: this.daten.zahlungen };
  /** Nicht ganz bezahlte Jahre und danach das nächste. */
  protected readonly jahre = signal(zahlbareJahre(this.beitraege));
  /** Bei einer Zahlung im Dezember ist das nächste Jahr dabei, deshalb hängen die Jahre davon ab. */
  private readonly gezahltAm = signal(heute());
  protected readonly zahlungsarten = PAY_METHODS;
  /** Das Jahr, dessen Beitrag trotz Dezember nur für ein Jahr gilt, weil es schon eine Beratung gab. */
  protected readonly nurEinJahr = computed(() => nurEinJahr(this.beitraege, this.gezahltAm()));

  protected readonly form = inject(NonNullableFormBuilder).group({
    jahr: vorgewaehltesJahr(this.beitraege),
    betrag: [
      this.vorschlag(vorgewaehltesJahr(this.beitraege)),
      [betragGueltig, hoechstensOffen((jahr) => offenerBetrag(this.daten.zahlungen, jahr))],
    ],
    datum: [heute(), datumBisHeute],
    art: PAY_METHODS[0],
  });

  constructor() {
    const { betrag } = this.form.controls;
    this.form.controls.jahr.valueChanges.pipe(takeUntilDestroyed()).subscribe((jahr) => {
      // Was jemand getippt hat, bleibt. Ob es für das neue Jahr zu viel ist, wird neu geprüft.
      if (betrag.dirty) betrag.updateValueAndValidity();
      else betrag.setValue(this.vorschlag(jahr));
    });
    this.form.controls.datum.valueChanges.pipe(takeUntilDestroyed()).subscribe((text) => {
      const datum = parseDatum(text);
      if (!datum) return;
      this.gezahltAm.set(formatDatum(datum));
      this.jahre.set(zahlbareJahre(this.beitraege, this.gezahltAm()));
      const { jahr } = this.form.controls;
      if (!this.jahre().includes(jahr.value)) {
        jahr.setValue(vorgewaehltesJahr(this.beitraege, this.gezahltAm()));
      }
    });
  }

  /** „2026 · noch 29,00 € offen“. Ist der Beitrag nicht bekannt, nur das Jahr. */
  protected jahrMitRest(jahr: number): string {
    const text = jahrText(this.beitraege, jahr, this.gezahltAm());
    const offen = offenerBetrag(this.daten.zahlungen, jahr);
    if (offen === null) return text;
    return `${text} · ${this.sprache.satz('nochOffen', { betrag: formatBetrag(offen) })}`;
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

const personenfelder = ({ vorname, nachname, geburt }: Personenangaben) => ({
  vorname: [vorname, pflicht],
  nachname: [nachname, pflicht],
  geburt: [geburt, [datumBisHeute, pflicht]],
});

const personenangaben = ({ vorname, nachname, geburt }: Personenangaben): Personenangaben => ({
  vorname: vorname.trim(),
  nachname: nachname.trim(),
  geburt: formatDatum(parseDatum(geburt)!),
});

@Component({
  selector: 'app-daten-pruefen-dialog',
  imports: [ReactiveFormsModule, DialogRahmen, Textfeld],
  template: `
    <app-dialog-rahmen titel="Daten prüfen" [speichert]="einmal.laeuft()" (speichern)="speichern()">
      <div class="feld-raster">
        <app-textfeld label="Vorname" [hoechstens]="100" [control]="form.controls.vorname" />
        <app-textfeld label="Nachname" [hoechstens]="100" [control]="form.controls.nachname" />
        <app-textfeld
          class="breit"
          label="Geburtsdatum"
          art="datum"
          [kalender]="false"
          ergaenzeJahr="vergangenes"
          [control]="form.controls.geburt"
        />
      </div>
    </app-dialog-rahmen>
  `,
})
export class DatenPruefenDialog {
  private readonly ref = inject(DialogRef);
  private readonly daten = inject<Speichern<Personenangaben> & { member: Member }>(DIALOG_DATA);
  protected readonly einmal = speicherer();

  protected readonly form = inject(NonNullableFormBuilder).group({
    ...personenfelder(this.daten.member),
  });

  protected speichern(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    this.einmal(
      () => this.daten.speichern(personenangaben(this.form.getRawValue())),
      () => this.ref.close(),
    );
  }
}

@Component({
  selector: 'app-stammdaten-dialog',
  imports: [ReactiveFormsModule, DialogRahmen, Textfeld, Laenderwahl, Sprachwahl, TPipe],
  template: `
    <app-dialog-rahmen
      titel="Stammdaten bearbeiten"
      [speichert]="einmal.laeuft()"
      (speichern)="speichern()"
    >
      <div class="feld-raster">
        @if (person) {
          <app-textfeld label="Vorname" [hoechstens]="100" [control]="person.controls.vorname" />
          <app-textfeld label="Nachname" [hoechstens]="100" [control]="person.controls.nachname" />
          <app-textfeld
            class="breit"
            label="Geburtsdatum"
            art="datum"
            [kalender]="false"
            ergaenzeJahr="vergangenes"
            [control]="person.controls.geburt"
          />
        }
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
  private readonly daten = inject<
    Speichern<StammdatenAenderung> & { detail: Detail; person: Personenangaben | null }
  >(DIALOG_DATA);
  private readonly detail = this.daten.detail;
  protected readonly einmal = speicherer();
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
  protected readonly langeFelder: string[] = [
    'adresse',
    'dienstgeber',
    'dienstgeberAdresse',
    'dienstgeberTelefon',
    // Mit nur einer der beiden Nummern stünde die E-Mail sonst allein in ihrer Zeile.
    ...(!this.detail.festnetz !== !this.detail.arbeit ? ['email'] : []),
  ];

  private readonly fb = inject(NonNullableFormBuilder);
  /** Name und Geburtsdatum, nur für Admins. */
  protected readonly person = this.daten.person && this.fb.group(personenfelder(this.daten.person));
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
    this.person?.markAllAsTouched();
    if (this.form.invalid || this.person?.invalid) return;
    const neu = {
      ...this.form.getRawValue(),
      ...(this.person && personenangaben(this.person.getRawValue())),
    };
    this.einmal(
      () => this.daten.speichern(neu),
      () => this.ref.close(),
    );
  }
}
