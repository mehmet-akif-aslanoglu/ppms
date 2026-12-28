import { Component, computed, inject } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { DIALOG_DATA, Dialog, DialogRef } from '@angular/cdk/dialog';
import { NonNullableFormBuilder, ReactiveFormsModule, ValidatorFn } from '@angular/forms';
import { LucideCircleAlert, LucideTrash2 } from '@lucide/angular';
import {
  Observable,
  catchError,
  debounceTime,
  defaultIfEmpty,
  map,
  merge,
  of,
  startWith,
  switchMap,
} from 'rxjs';
import { formatDatum, liegtZwischen, parseDatum, sortierwert } from '../../core/datum';
import { heute } from '../../core/heute';
import { NeueSperre, SPERRGRUENDE, Sperre, Termin } from '../../core/models';
import { TerminService } from '../../core/services';
import {
  OEFFNET,
  SCHLIESST,
  letzterTermintag,
  minuten,
  plusTage,
  ueberschneidenSich,
  uhrzeit,
} from '../../core/termine';
import { SatzPipe, TPipe } from '../../i18n/pipes';
import { SpracheService } from '../../i18n/sprache.service';
import { DIALOG, DialogRahmen, Rueckfrage, RueckfrageDialog } from '../../shared/dialoge';
import { datumGueltig, fehler } from '../../shared/pruefungen';
import { speicherer } from '../../shared/speicherer';
import { Textfeld } from '../../shared/textfeld';

export interface SperreDialogDaten {
  /** null beim Anlegen. */
  sperre: Sperre | null;
  /** Der vorgeschlagene Tag beim Anlegen. */
  tag: string;
  speichern: (werte: NeueSperre) => Observable<unknown>;
  loeschen: () => Observable<unknown>;
}

/** So weit reicht die Liste der Sperren. Später darf keine beginnen, sonst wäre sie dort nicht zu finden. */
export const letzterSperrtag = (): string => plusTage(heute(), 365);

const VIERTELSTUNDE = 15;
/** Jede Viertelstunde der Öffnungszeit, mit Anfang und Ende. */
const UHRZEITEN = Array.from(
  { length: (minuten(SCHLIESST) - minuten(OEFFNET)) / VIERTELSTUNDE + 1 },
  (_, i) => uhrzeit(minuten(OEFFNET) + i * VIERTELSTUNDE),
);

type Zeitraum = Pick<Sperre, 'von' | 'bis' | 'zeit'>;

const liegtIn = (t: Termin, { von, bis, zeit }: Zeitraum): boolean =>
  liegtZwischen(t.datum, von, bis) &&
  (!zeit || ueberschneidenSich(t, { von: zeit.von, dauer: minuten(zeit.bis) - minuten(zeit.von) }));

/** Legt eine Sperre an, ändert oder löscht sie. Schließt erst, wenn das gelungen ist. */
@Component({
  selector: 'app-sperre-dialog',
  imports: [
    ReactiveFormsModule,
    DialogRahmen,
    Textfeld,
    SatzPipe,
    TPipe,
    LucideCircleAlert,
    LucideTrash2,
  ],
  template: `
    <app-dialog-rahmen
      [titel]="sperre ? 'Sperre bearbeiten' : 'Sperre anlegen'"
      [speichert]="einmal.laeuft()"
      (speichern)="speichern()"
    >
      <div class="feld-raster" [formGroup]="form">
        <div class="feld breit">
          <label for="grund">{{ 'Grund' | t }}</label>
          <select id="grund" class="eingabe" formControlName="grund">
            @for (grund of gruende; track grund) {
              <option [value]="grund">{{ grund | t }}</option>
            }
          </select>
        </div>
        <app-textfeld label="Von" art="datum" [control]="form.controls.von" />
        <app-textfeld label="Bis" art="datum" [control]="form.controls.bis" />
        <!-- Immer da, damit ein Vorleseprogramm den Hinweis ansagt, sobald er erscheint. -->
        <div class="termine breit" role="status">
          @if (betroffen() !== 0) {
            <p>
              <svg lucideCircleAlert></svg>
              @if (betroffen(); as n) {
                @if (n === 1) {
                  {{ 'In dieser Zeit steht schon 1 Termin. Er bleibt bestehen.' | t }}
                } @else {
                  {{ 'sperreMitTerminen' | satz: { n } }}
                }
              } @else {
                {{ 'Ob in dieser Zeit Termine stehen, ließ sich nicht prüfen.' | t }}
              }
            </p>
          }
        </div>
        <fieldset class="feld breit">
          <legend>{{ 'Zeitraum' | t }}</legend>
          <div class="segment">
            <label>
              <input type="radio" formControlName="ganztaegig" [value]="true" />
              <span>{{ 'Ganztägig' | t }}</span>
            </label>
            <label>
              <input type="radio" formControlName="ganztaegig" [value]="false" />
              <span>{{ 'Uhrzeit' | t }}</span>
            </label>
          </div>
        </fieldset>
        @if (!form.controls.ganztaegig.value) {
          <div class="feld">
            <label for="zeit-von">{{ 'Von' | t }} ({{ 'Uhrzeit' | t }})</label>
            <select id="zeit-von" class="eingabe" formControlName="zeitVon">
              @for (zeit of anfaenge; track zeit) {
                <option [value]="zeit">{{ zeit }}</option>
              }
            </select>
          </div>
          <div class="feld">
            <label for="zeit-bis">{{ 'Bis' | t }} ({{ 'Uhrzeit' | t }})</label>
            <select id="zeit-bis" class="eingabe" formControlName="zeitBis">
              @for (zeit of enden(); track zeit) {
                <option [value]="zeit">{{ zeit }}</option>
              }
            </select>
          </div>
        }
        <app-textfeld
          class="breit"
          label="Notiz"
          platzhalter="Optional"
          [hoechstens]="500"
          [control]="form.controls.notiz"
        />
        @if (sperre) {
          <button type="button" class="knopf still loeschen" (click)="loeschen()">
            <svg lucideTrash2></svg>
            {{ 'Sperre löschen' | t }}
          </button>
        }
      </div>
    </app-dialog-rahmen>
  `,
  styles: `
    .loeschen {
      justify-self: start;
      margin-left: -12px;
      padding: 0 12px;
      color: var(--negative);
    }
    .termine p {
      display: flex;
      gap: 8px;
      font-weight: 600;
      color: var(--pending);
    }
    .termine svg {
      margin-top: 1px;
    }
    /* Leer soll sie keinen Platz brauchen. */
    .termine:empty {
      margin-top: -16px;
    }
  `,
})
export class SperreDialog {
  private readonly ref = inject(DialogRef);
  private readonly dialog = inject(Dialog);
  private readonly sprache = inject(SpracheService);
  private readonly termine = inject(TerminService);
  protected readonly einmal = speicherer();
  private readonly daten = inject<SperreDialogDaten>(DIALOG_DATA);
  protected readonly sperre = this.daten.sperre;

  protected readonly gruende = SPERRGRUENDE;
  protected readonly anfaenge = UHRZEITEN.slice(0, -1);

  /** Eine laufende Sperre darf ihren Beginn behalten, ein neuer Beginn muss ab heute liegen. */
  private readonly beginnMoeglich: ValidatorFn = (control) => {
    const tag = parseDatum(control.value);
    if (!tag) return datumGueltig(control);
    const datum = formatDatum(tag);
    if (datum === this.sperre?.von) return null;
    if (sortierwert(datum) < sortierwert(heute())) {
      return fehler({ satz: 'nichtVor', werte: { datum: heute() } });
    }
    return sortierwert(datum) > sortierwert(letzterSperrtag())
      ? fehler({ satz: 'nichtNach', werte: { datum: letzterSperrtag() } })
      : null;
  };

  private readonly nichtVorBeginn: ValidatorFn = (control) => {
    const bis = parseDatum(control.value);
    if (!bis) return datumGueltig(control);
    const von = parseDatum(control.parent?.get('von')?.value ?? '');
    return von && bis < von
      ? fehler({ satz: 'nichtVor', werte: { datum: formatDatum(von) } })
      : null;
  };

  protected readonly form = inject(NonNullableFormBuilder).group({
    // Feiertage trägt das Backend selbst ein.
    grund: this.sperre?.grund ?? 'Betriebsurlaub',
    von: [this.sperre?.von ?? this.daten.tag, this.beginnMoeglich],
    bis: [this.sperre?.bis ?? this.daten.tag, this.nichtVorBeginn],
    ganztaegig: !this.sperre?.zeit,
    zeitVon: this.sperre?.zeit?.von ?? OEFFNET,
    zeitBis: this.sperre?.zeit?.bis ?? SCHLIESST,
    notiz: this.sperre?.notiz ?? '',
  });

  private readonly zeitVon = toSignal(this.form.controls.zeitVon.valueChanges, {
    initialValue: this.form.controls.zeitVon.value,
  });
  /** Zur Auswahl stehen nur Zeiten nach dem Beginn. */
  protected readonly enden = computed(() => UHRZEITEN.filter((zeit) => zeit > this.zeitVon()));

  /** So viele Termine stehen schon in dieser Zeit. null heißt: Das ließ sich nicht prüfen. */
  protected readonly betroffen = toSignal(
    merge(
      this.form.controls.von.valueChanges,
      this.form.controls.bis.valueChanges,
      this.form.controls.ganztaegig.valueChanges,
      this.form.controls.zeitVon.valueChanges,
      this.form.controls.zeitBis.valueChanges,
    ).pipe(
      startWith(null),
      debounceTime(300),
      switchMap(() => this.zaehleTermine()),
    ),
    { initialValue: 0 },
  );

  constructor() {
    const { von, bis, zeitVon, zeitBis } = this.form.controls;
    // „Bis“ geht bei einem einzelnen Tag mit, solange dort niemand selbst etwas eingetragen hat.
    const einTag = von.value === bis.value;
    von.valueChanges.pipe(takeUntilDestroyed()).subscribe((datum) => {
      if (einTag && !bis.dirty) bis.setValue(datum);
      else bis.updateValueAndValidity();
    });
    zeitVon.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => {
      if (!this.enden().includes(zeitBis.value)) zeitBis.setValue(this.enden()[0]);
    });
  }

  /** Nur mit gültigem „Von“ und „Bis“ aufrufen. */
  private zeitraum(): Zeitraum {
    const { von, bis, ganztaegig, zeitVon, zeitBis } = this.form.getRawValue();
    return {
      von: formatDatum(parseDatum(von)!),
      bis: formatDatum(parseDatum(bis)!),
      zeit: ganztaegig ? null : { von: zeitVon, bis: zeitBis },
    };
  }

  /** Ohne die Termine, die schon in der bisherigen Sperre lagen. */
  private zaehleTermine(): Observable<number | null> {
    const { von, bis } = this.form.controls;
    if (von.invalid || bis.invalid) return of(0);
    const neu = this.zeitraum();
    // Vergangene zählen nicht, und weiter als ein Jahr voraus gibt es keine Termine.
    const ab = liegtZwischen(heute(), neu.von, neu.bis) ? heute() : neu.von;
    const ende = liegtZwischen(letzterTermintag(), neu.von, neu.bis) ? letzterTermintag() : neu.bis;
    return this.termine.list(ab, ende, false, true).pipe(
      map(
        (termine) =>
          termine.filter(
            (t) =>
              t.status === 'Geplant' &&
              liegtIn(t, neu) &&
              !(this.sperre && liegtIn(t, this.sperre)),
          ).length,
      ),
      // Bei einem Ausfall endet das Laden ohne Wert.
      catchError(() => of(null)),
      defaultIfEmpty(null),
    );
  }

  protected speichern(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    const { grund, notiz } = this.form.getRawValue();
    const sperre: NeueSperre = { grund, ...this.zeitraum(), notiz: notiz.trim() };
    this.einmal(
      () => this.daten.speichern(sperre),
      () => this.ref.close(),
    );
  }

  protected loeschen(): void {
    const frage: Rueckfrage = {
      titel: 'Sperre löschen?',
      text: 'In dieser Zeit sind dann wieder Termine möglich.',
      knopf: 'Sperre löschen',
    };
    this.dialog
      .open<boolean>(RueckfrageDialog, {
        ...DIALOG,
        data: frage,
        ariaLabel: this.sprache.t(frage.titel),
      })
      .closed.subscribe((ja) => {
        if (!ja) return;
        this.einmal(
          () => this.daten.loeschen(),
          () => this.ref.close(),
        );
      });
  }
}
