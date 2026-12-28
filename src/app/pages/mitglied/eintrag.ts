import { Component, input } from '@angular/core';
import { Note } from '../../core/models';

/** Eine Notiz oder ein Eintrag der Sperrliste, die Knöpfe dazu stehen rechts daneben. */
@Component({
  selector: 'app-eintrag',
  template: `
    <div class="inhalt">
      <span class="klein">{{ eintrag().datum }} · {{ eintrag().autor }}</span>
      <p>{{ eintrag().text }}</p>
      <ng-content select="[zusatz]" />
    </div>
    <ng-content />
  `,
  styles: `
    :host {
      display: flex;
      align-items: flex-start;
      gap: 0 4px;
    }

    .inhalt {
      flex: 1;
      min-width: 0;
      overflow-wrap: anywhere;
    }

    /* Umbrüche aus der Eingabe bleiben. */
    p {
      white-space: pre-line;
    }
  `,
})
export class Eintrag {
  readonly eintrag = input.required<Note>();
}
