import { Component, computed, input } from '@angular/core';
import { teileTreffer } from '../core/suche';

/** Zeigt einen Namen und hebt darin den gesuchten Teil hervor. */
@Component({
  selector: 'app-treffer',
  // prettier-ignore
  template: `{{ teile().vor }}<mark>{{ teile().treffer }}</mark>{{ teile().nach }}`,
  styles: `
    mark {
      border-radius: 4px;
      background: #ffe39a;
      color: inherit;
    }
  `,
})
export class Treffer {
  readonly text = input.required<string>();
  readonly suche = input.required<string>();
  protected readonly teile = computed(() => teileTreffer(this.text(), this.suche()));
}
