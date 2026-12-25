import { Component, input, output } from '@angular/core';
import { LucideChevronLeft, LucideChevronRight } from '@lucide/angular';
import { SatzPipe, TPipe } from '../i18n/pipes';

/** „Zurück – Seite 1 von 3 – Weiter“ unter einer Liste. Bei nur einer Seite steht hier nichts. */
@Component({
  selector: 'app-blaettern',
  imports: [SatzPipe, TPipe, LucideChevronLeft, LucideChevronRight],
  template: `
    @if (seiten() > 1) {
      <nav [attr.aria-label]="'Seiten' | t">
        <button
          type="button"
          class="knopf"
          [disabled]="seite() === 1"
          (click)="wechsel.emit(seite() - 1)"
        >
          <svg lucideChevronLeft></svg>
          {{ 'Zurück' | t }}
        </button>
        <span>{{ 'seiteVon' | satz: { n: seite(), gesamt: seiten() } }}</span>
        <button
          type="button"
          class="knopf"
          [disabled]="seite() === seiten()"
          (click)="wechsel.emit(seite() + 1)"
        >
          {{ 'Weiter' | t }}
          <svg lucideChevronRight></svg>
        </button>
      </nav>
    }
  `,
  styles: `
    nav {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: center;
      gap: 8px 16px;
    }
    button:disabled {
      opacity: 0.4;
      cursor: default;
    }
    /* Am schmalen Handy steht die Seitenzahl über den beiden Knöpfen. */
    @media (max-width: 374px) {
      span {
        order: -1;
        width: 100%;
        text-align: center;
      }
    }
  `,
})
export class Blaettern {
  readonly seite = input.required<number>();
  readonly seiten = input.required<number>();
  readonly wechsel = output<number>();
}
