import { Component, output } from '@angular/core';
import { TPipe } from '../i18n/pipes';

/** Steht statt der Daten, wenn sie nicht geladen werden konnten. Sonst sähe alles leer aus. */
@Component({
  selector: 'app-ladefehler',
  imports: [TPipe],
  template: `
    <p role="alert">{{ 'Das konnte nicht geladen werden.' | t }}</p>
    <button type="button" class="knopf" (click)="nochmal.emit()">
      {{ 'Noch einmal versuchen' | t }}
    </button>
  `,
  styles: `
    :host {
      display: grid;
      justify-items: center;
      gap: 12px;
      padding: 24px 16px;
      text-align: center;
    }
  `,
})
export class Ladefehler {
  readonly nochmal = output<void>();
}
