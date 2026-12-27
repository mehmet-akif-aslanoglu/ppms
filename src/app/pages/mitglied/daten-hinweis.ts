import { Component, output } from '@angular/core';
import { LucideTriangleAlert } from '@lucide/angular';
import { TPipe } from '../../i18n/pipes';

/** Unter dem Kopf der Akte, solange Name und Geburtsdatum noch zu vergleichen sind. */
@Component({
  selector: 'app-daten-hinweis',
  imports: [TPipe, LucideTriangleAlert],
  host: { class: 'karte' },
  template: `
    <svg lucideTriangleAlert></svg>
    <div>
      <h2>{{ 'Daten prüfen' | t }}</h2>
      <p>{{ 'Bitte Name und Geburtsdatum mit der Person vergleichen.' | t }}</p>
    </div>
    <button type="button" class="knopf" (click)="pruefen.emit()">{{ 'Prüfen' | t }}</button>
  `,
  styles: `
    :host {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 12px;
    }

    svg {
      flex: none;
      color: var(--pending);
    }

    /* Wird es eng, rutscht der Knopf darunter. */
    div {
      flex: 1 1 200px;
    }
  `,
})
export class DatenHinweis {
  readonly pruefen = output<void>();
}
