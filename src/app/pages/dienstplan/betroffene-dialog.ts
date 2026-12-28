import { Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { DIALOG_DATA } from '@angular/cdk/dialog';
import { Termin } from '../../core/models';
import { LeistungService } from '../../core/services';
import { endeVon } from '../../core/termine';
import { TPipe } from '../../i18n/pipes';
import { DialogRahmen } from '../../shared/dialoge';
import { leistungsName } from '../kalender/leistungsinfo';

export interface BetroffeneDaten {
  /** „Donnerstag, 10. Dezember 2026“ */
  tag: string;
  termine: Termin[];
}

/** Zeigt vor dem Speichern, welche Termine nicht mehr zum geänderten Tag passen. */
@Component({
  selector: 'app-betroffene-dialog',
  imports: [DialogRahmen, TPipe],
  template: `
    <app-dialog-rahmen titel="Diese Termine passen nicht mehr" knopf="">
      <p>{{ daten.tag }}</p>
      <ul>
        @for (t of daten.termine; track t.id) {
          <li>
            <span class="zeit">{{ t.von }}–{{ ende(t) }}</span>
            <div>
              <strong>{{ t.name }}</strong>
              <div class="klein">
                {{ leistung(t) | t }} · {{ t.beraterId ? t.berater : ('Allgemein' | t) }}
              </div>
            </div>
          </li>
        }
      </ul>
    </app-dialog-rahmen>
  `,
  styles: `
    li {
      display: grid;
      grid-template-columns: 112px minmax(0, 1fr);
      gap: 12px;
      padding: 12px 0;
      border-top: 1px solid var(--line);
      overflow-wrap: anywhere;
    }
    .zeit {
      white-space: nowrap;
    }
  `,
})
export class BetroffeneDialog {
  protected readonly daten = inject<BetroffeneDaten>(DIALOG_DATA);
  private readonly leistungen = toSignal(inject(LeistungService).list(), { initialValue: [] });

  protected readonly ende = endeVon;
  protected readonly leistung = (t: Termin): string => leistungsName(t, this.leistungen());
}
