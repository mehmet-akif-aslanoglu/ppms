import { Component, DestroyRef, OnInit, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl } from '@angular/forms';
import { _IdGenerator } from '@angular/cdk/a11y';
import { TPipe } from '../i18n/pipes';

const SPRACHEN = [
  'Deutsch',
  'Türkisch',
  'Kurdisch',
  'Arabisch',
  'Englisch',
  'Bosnisch/Kroatisch/Serbisch',
  'Persisch',
  'Rumänisch',
  'Bulgarisch',
  'Slowakisch',
];

const teile = (text: string): string[] =>
  text
    .split(',')
    .map((teil) => teil.trim())
    .filter(Boolean);

/**
 * Sprachen zum Anklicken. Das Feld dahinter bleibt ein Text wie „Türkisch, Deutsch“, was nicht in der
 * Liste ist, steht unter „Andere“.
 */
@Component({
  selector: 'app-sprachwahl',
  imports: [TPipe],
  template: `
    <fieldset class="feld">
      <legend [class.nur-vorlesen]="!beschriftet()">{{ 'Sprachen' | t }}</legend>
      <div class="sprachen">
        @for (name of sprachen; track name) {
          <label class="wahl">
            <input
              type="checkbox"
              [checked]="gewaehlt().includes(name)"
              (change)="waehle(name, $any($event.target).checked)"
            />
            {{ name | t }}
          </label>
        }
      </div>
    </fieldset>
    <div class="feld">
      <label [for]="id">{{ 'Andere' | t }}</label>
      <input
        class="eingabe"
        type="text"
        autocomplete="off"
        [id]="id"
        [value]="andere()"
        (input)="schreibeAndere($any($event.target).value)"
      />
    </div>
  `,
  styles: `
    :host {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      gap: 12px;
    }
    .sprachen {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }
    .wahl {
      display: flex;
      align-items: center;
      gap: 8px;
      min-width: 0;
      min-height: 48px;
      padding: 8px 12px;
      border: 1px solid var(--field-line);
      border-radius: var(--radius-feld);
      overflow-wrap: anywhere;
      cursor: pointer;
    }
    .wahl:has(:checked) {
      border-color: var(--accent);
      font-weight: 600;
    }
    input[type='checkbox'] {
      flex: none;
      width: 20px;
      height: 20px;
      margin: 0;
      accent-color: var(--accent);
    }
  `,
})
export class Sprachwahl implements OnInit {
  readonly control = input.required<FormControl<string>>();
  /** Ohne sichtbare Überschrift, wenn schon eine darüber steht. */
  readonly beschriftet = input(true);

  private readonly destroyRef = inject(DestroyRef);
  protected readonly id = inject(_IdGenerator).getId('sprache-');
  protected readonly sprachen = SPRACHEN;
  protected readonly gewaehlt = signal<string[]>([]);
  protected readonly andere = signal('');
  /** Was zuletzt von hier kam. Alles andere kommt von außen und wird neu gelesen. */
  private geschrieben: string | null = null;

  ngOnInit(): void {
    const control = this.control();
    this.lese(control.value);
    control.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((wert) => {
      if (wert !== this.geschrieben) this.lese(wert);
    });
  }

  protected waehle(name: string, an: boolean): void {
    this.gewaehlt.update((alle) => (an ? [...alle, name] : alle.filter((s) => s !== name)));
    this.schreibe();
  }

  protected schreibeAndere(text: string): void {
    this.andere.set(text);
    this.schreibe();
  }

  private lese(wert: string): void {
    const alle = teile(wert);
    this.gewaehlt.set(alle.filter((s) => SPRACHEN.includes(s)));
    this.andere.set(alle.filter((s) => !SPRACHEN.includes(s)).join(', '));
  }

  private schreibe(): void {
    this.geschrieben = [...this.gewaehlt(), ...teile(this.andere())].join(', ');
    this.control().setValue(this.geschrieben);
  }
}
