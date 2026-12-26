import { Component, computed, inject, input, output } from '@angular/core';
import { LucidePencil, LucidePlus, LucideTrash2 } from '@lucide/angular';
import { Note } from '../../core/models';
import { AuthService } from '../../core/services';
import { SatzPipe, TPipe } from '../../i18n/pipes';

/** Die Tabs „Notizen“ und „Sperrliste“ in der Akte. */
@Component({
  selector: 'app-eintraege',
  imports: [TPipe, SatzPipe, LucidePencil, LucidePlus, LucideTrash2],
  template: `
    <ul>
      @for (e of eintraege(); track e.id) {
        <li>
          <div>
            <span class="klein">{{
              'angelegtAmVon' | satz: { datum: e.datum, name: e.autor }
            }}</span>
            <p>{{ e.text }}</p>
          </div>
          <div class="knopfpaar">
            <button
              type="button"
              class="knopf still nur-icon"
              [attr.aria-label]="'Bearbeiten' | t"
              [title]="'Bearbeiten' | t"
              (click)="bearbeiten.emit(e)"
            >
              <svg lucidePencil></svg>
            </button>
            @if (!nurEigeneLoeschen() || alle() || e.autorId === ich()) {
              <button
                type="button"
                class="knopf still nur-icon"
                [attr.aria-label]="'Löschen' | t"
                [title]="'Löschen' | t"
                (click)="loeschen.emit(e)"
              >
                <svg lucideTrash2></svg>
              </button>
            }
          </div>
        </li>
      } @empty {
        <li class="nichts">{{ 'Keine Einträge' | t }}</li>
      }
    </ul>
    <p class="mehr">
      <button type="button" class="knopf" (click)="anlegen.emit()">
        <svg lucidePlus></svg>
        {{ neu() | t }}
      </button>
    </p>
  `,
  styles: `
    li {
      display: flex;
      align-items: start;
      gap: 8px;
      padding: 16px 20px;
    }
    li + li {
      border-top: 1px solid var(--line);
    }
    li > div:first-child {
      flex: 1;
      min-width: 0;
    }
    p {
      overflow-wrap: anywhere;
    }
    li p {
      white-space: pre-line;
    }
    .nichts {
      justify-content: center;
      padding-block: 32px;
      color: var(--text-2);
    }
    .mehr {
      display: flex;
      justify-content: flex-end;
      padding: 12px 20px;
      border-top: 1px solid var(--line);
    }
  `,
})
export class Eintraege {
  readonly eintraege = input.required<Note[]>();
  /** Die Beschriftung des Knopfs unten. */
  readonly neu = input.required<string>();
  /** Fremde Einträge löscht dann nur, wer das Recht dazu hat. */
  readonly nurEigeneLoeschen = input(false);
  readonly anlegen = output<void>();
  readonly bearbeiten = output<Note>();
  readonly loeschen = output<Note>();

  private readonly sitzung = inject(AuthService).sitzung;
  protected readonly ich = computed(() => this.sitzung()?.id);
  protected readonly alle = computed(
    () => this.sitzung()?.rechte.includes('fremdes_loeschen') ?? false,
  );
}
