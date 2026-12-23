import { Component, computed, inject, input } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { _IdGenerator } from '@angular/cdk/a11y';
import { map, startWith, switchMap } from 'rxjs';
import { formatDatum, parseDatum } from '../core/datum';
import { formatSvn } from '../core/svn';
import { formatBetrag, parseBetrag } from '../core/zahlen';
import { TPipe } from '../i18n/pipes';
import { Text } from '../i18n/sprache.service';

type FeldArt = 'text' | 'passwort' | 'datum' | 'svn' | 'betrag';

/** Bringt die Eingabe beim Verlassen des Feldes und bei Enter in die übliche Schreibweise. */
const ORDNEN: Partial<Record<FeldArt, (text: string) => string>> = {
  datum: (text) => {
    const datum = parseDatum(text);
    return datum ? formatDatum(datum) : text;
  },
  svn: formatSvn,
  betrag: (text) => {
    const betrag = parseBetrag(text);
    return betrag === null ? text : formatBetrag(betrag).slice(0, -2);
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
};

/** Beschriftung, Eingabefeld und Fehlermeldung in einem. */
@Component({
  selector: 'app-textfeld',
  imports: [ReactiveFormsModule, TPipe],
  host: { class: 'feld' },
  template: `
    <label [for]="id">{{ label() | t }}</label>
    <input
      class="eingabe"
      [id]="id"
      [type]="art() === 'passwort' ? 'password' : 'text'"
      [formControl]="control()"
      [placeholder]="platzhalterText() | t"
      [attr.inputmode]="tastatur()"
      [attr.autocomplete]="autocomplete()"
      [attr.aria-invalid]="fehler() ? true : null"
      [attr.aria-describedby]="fehler() ? id + '-fehler' : null"
      (blur)="ordne()"
      (keydown.enter)="ordne()"
    />
    @if (fehler(); as text) {
      <p class="feld-fehler" [id]="id + '-fehler'">{{ text | t }}</p>
    }
  `,
})
export class Textfeld {
  readonly label = input.required<string>();
  readonly control = input.required<FormControl<string>>();
  readonly art = input<FeldArt>('text');
  readonly platzhalter = input('');
  readonly autocomplete = input('off');

  protected readonly id = inject(_IdGenerator).getId('feld-');
  protected readonly platzhalterText = computed(
    () => this.platzhalter() || PLATZHALTER[this.art()] || '',
  );
  protected readonly tastatur = computed(() => TASTATUR[this.art()] ?? null);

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

  protected ordne(): void {
    const control = this.control();
    const geordnet = ORDNEN[this.art()]?.(control.value) ?? control.value;
    if (geordnet !== control.value) control.setValue(geordnet);
  }
}
