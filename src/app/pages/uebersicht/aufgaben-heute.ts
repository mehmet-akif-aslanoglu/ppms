import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SatzPipe, TPipe } from '../../i18n/pipes';
import { AufgabeZeile } from '../../shared/aufgabe-zeile';
import { AufgabenStand } from '../../shared/aufgaben-stand';
import { AufgabeOeffner } from '../aufgaben/aufgabe-oeffner';

/** Mehr Zeilen stehen nicht auf der Startseite. */
const MAX_AUFGABEN = 5;

/** Was heute fällig oder überfällig ist, für mich oder für alle. */
@Component({
  selector: 'app-aufgaben-heute',
  imports: [RouterLink, TPipe, SatzPipe, AufgabeZeile],
  template: `
    @if (stand.darf() && stand.offene()) {
      <section class="karte">
        <h2>{{ 'Aufgaben für heute' | t }}</h2>
        <ul>
          @for (a of gezeigt(); track a.id) {
            <li>
              <app-aufgabe-zeile [aufgabe]="a" (bearbeiten)="oeffner.oeffne({ aufgabe: a })" />
            </li>
          } @empty {
            <li class="leer">{{ 'Heute ist nichts fällig' | t }}</li>
          }
        </ul>
        @if (weitere(); as n) {
          <p class="klein">{{ 'undWeitere' | satz: { n } }}</p>
        }
        <a routerLink="/aufgaben">{{ 'Alle Aufgaben anzeigen' | t }}</a>
      </section>
    }
  `,
  styles: `
    /* Ohne das Recht bleibt auch kein leerer Abstand zwischen den Karten. */
    :host {
      display: contents;
    }
    h2 {
      margin-bottom: 8px;
    }
    li + li {
      border-top: 1px solid var(--line);
    }
    .leer {
      padding: 8px 0;
      color: var(--text-2);
    }
    a {
      display: flex;
      align-items: center;
      min-height: 44px;
      margin-top: 4px;
      font-weight: 600;
    }
  `,
})
export class AufgabenHeute {
  protected readonly stand = inject(AufgabenStand);
  protected readonly oeffner = inject(AufgabeOeffner);
  protected readonly gezeigt = computed(() => this.stand.faellig().slice(0, MAX_AUFGABEN));
  protected readonly weitere = computed(() => this.stand.faellig().length - this.gezeigt().length);
}
