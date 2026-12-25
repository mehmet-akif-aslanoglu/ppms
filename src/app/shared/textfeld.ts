import { Component, computed, inject, input } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { _IdGenerator } from '@angular/cdk/a11y';
import { map, startWith, switchMap } from 'rxjs';
import { formatDatum, parseDatum, punkteBeimTippen } from '../core/datum';
import { formatSvn, leerzeichenBeimTippen } from '../core/svn';
import { formatBetragFeld, parseBetrag } from '../core/zahlen';
import { TPipe } from '../i18n/pipes';
import { Text } from '../i18n/sprache.service';
import { pflicht } from './pruefungen';

type FeldArt = 'text' | 'passwort' | 'datum' | 'svn' | 'betrag' | 'tel' | 'email';

/** Bringt die Eingabe beim Verlassen des Feldes und bei Enter in die übliche Schreibweise. */
const ORDNEN: Partial<Record<FeldArt, (text: string) => string>> = {
  datum: (text) => {
    const datum = parseDatum(text);
    return datum ? formatDatum(datum) : text;
  },
  // Das beim Tippen gesetzte Leerzeichen bleibt am Ende nicht stehen.
  svn: (text) => formatSvn(text.trim()),
  betrag: (text) => {
    const betrag = parseBetrag(text);
    return betrag === null ? text : formatBetragFeld(betrag);
  },
};
const PLATZHALTER: Partial<Record<FeldArt, string>> = {
  datum: 'TT.MM.JJJJ',
  svn: '0000 TTMMJJ',
};
const TASTATUR: Partial<Record<FeldArt, string>> = {
  datum: 'numeric',
  svn: 'numeric',
  betrag: 'decimal',
  email: 'email',
};

/** Was beim Tippen von selbst dazukommt. */
const BEIM_TIPPEN: Partial<Record<FeldArt, (text: string) => string>> = {
  datum: punkteBeimTippen,
  svn: leerzeichenBeimTippen,
};
/** Danach richtet sich am Handy die Tastatur. Alles andere ist ein Textfeld. */
const TYP: Partial<Record<FeldArt, string>> = {
  passwort: 'password',
  tel: 'tel',
};

/** Beschriftung, Eingabefeld und Fehlermeldung in einem. */
@Component({
  selector: 'app-textfeld',
  imports: [ReactiveFormsModule, TPipe],
  host: { class: 'feld' },
  template: `
    <label [for]="id">
      {{ label() | t }}
      @if (verlangt()) {
        <span aria-hidden="true">*</span>
      }
    </label>
    <input
      class="eingabe"
      [id]="id"
      [type]="typ()"
      [formControl]="control()"
      [placeholder]="platzhalterText() | t"
      [attr.inputmode]="tastatur()"
      [attr.maxlength]="hoechstens()"
      [attr.autocomplete]="autocomplete()"
      [attr.aria-required]="verlangt() ? true : null"
      [attr.aria-invalid]="fehler() ? true : null"
      [attr.aria-describedby]="fehler() ? id + '-fehler' : warnung() ? id + '-warnung' : null"
      (input)="beimTippen($event)"
      (blur)="ordne()"
      (keydown.enter)="ordne()"
    />
    @if (fehler(); as text) {
      <p class="feld-fehler" [id]="id + '-fehler'">{{ text | t }}</p>
    } @else if (warnung(); as text) {
      <p class="feld-warnung" [id]="id + '-warnung'">{{ text | t }}</p>
    }
  `,
})
export class Textfeld {
  readonly label = input.required<string>();
  readonly control = input.required<FormControl<string>>();
  readonly art = input<FeldArt>('text');
  readonly platzhalter = input('');
  /** So viele Zeichen passen hinein. */
  readonly hoechstens = input<number>();
  readonly autocomplete = input('off');
  /** Am Handy kommen nur Ziffern, z. B. bei der PLZ. */
  readonly ziffern = input(false);
  /** Steht unter dem Feld, hält aber nichts auf. */
  readonly warnung = input<Text | null>(null);

  protected readonly id = inject(_IdGenerator).getId('feld-');
  protected readonly platzhalterText = computed(
    () => this.platzhalter() || PLATZHALTER[this.art()] || '',
  );
  protected readonly typ = computed(() => TYP[this.art()] ?? 'text');
  protected readonly tastatur = computed(() =>
    this.ziffern() ? 'numeric' : (TASTATUR[this.art()] ?? null),
  );
  /** Pflichtfelder bekommen hinter der Beschriftung ein „*“. */
  protected readonly verlangt = computed(() => this.control().hasValidator(pflicht));

  /** Der Fehler erscheint erst, wenn das Feld verlassen oder „Weiter“ gedrückt wurde. */
  protected readonly fehler = toSignal(
    toObservable(this.control).pipe(
      switchMap((control) =>
        control.events.pipe(
          startWith(null),
          map((): Text | null => (control.touched && control.errors?.['meldung']) || null),
        ),
      ),
    ),
  );

  protected beimTippen(ereignis: Event): void {
    const ergaenze = BEIM_TIPPEN[this.art()];
    if (!ergaenze) return;
    const feld = ereignis.target as HTMLInputElement;
    // Beim Löschen käme der Punkt oder das Leerzeichen sofort wieder. Mitten im Text würde der Cursor springen.
    const loescht = (ereignis as InputEvent).inputType?.startsWith('delete');
    if (loescht || feld.selectionStart !== feld.value.length) return;
    const text = ergaenze(feld.value);
    if (text !== feld.value) this.control().setValue(text);
  }

  protected ordne(): void {
    const control = this.control();
    const geordnet = ORDNEN[this.art()]?.(control.value) ?? control.value;
    if (geordnet !== control.value) control.setValue(geordnet);
  }
}
