import {
  Component,
  DestroyRef,
  computed,
  inject,
  input,
  linkedSignal,
  output,
  signal,
} from '@angular/core';
import { LucideCheck, LucideX } from '@lucide/angular';
import { finalize } from 'rxjs';
import { Anwesenheit, Termin } from '../core/models';
import { TerminService } from '../core/services';
import { TPipe } from '../i18n/pipes';
import { MeldungService } from './meldung';
import { TermineGeaendert } from './termine-geaendert';

const MELDUNG: Record<Anwesenheit | '', string> = {
  Erschienen: 'Als erschienen eingetragen',
  'Nicht erschienen': 'Als nicht erschienen eingetragen',
  '': 'Eintrag entfernt',
};

/** Ein Klick speichert sofort, ob jemand gekommen ist. Ein zweiter auf dasselbe nimmt es zurück. */
@Component({
  selector: 'app-anwesenheit',
  imports: [TPipe, LucideCheck, LucideX],
  host: { role: 'group', '[attr.aria-label]': 'termin().name' },
  template: `
    @for (wert of werte; track wert) {
      <button
        type="button"
        class="knopf"
        [class.nicht]="wert === 'Nicht erschienen'"
        [attr.aria-pressed]="gewaehlt() === wert"
        (click)="waehle(wert)"
      >
        @if (gewaehlt() === wert) {
          @if (wert === 'Erschienen') {
            <svg lucideCheck size="18"></svg>
          } @else {
            <svg lucideX size="18"></svg>
          }
        }
        {{ wert | t }}
      </button>
    }
  `,
  styles: `
    :host {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }

    .knopf {
      min-height: 44px;
      padding: 0 12px;
      font-size: 15px;
      color: var(--text-2);
    }

    .knopf[aria-pressed='true'] {
      border-color: var(--accent);
      background: var(--accent-soft);
      color: var(--accent-hover);
    }

    .nicht[aria-pressed='true'] {
      border-color: var(--negative);
      background: color-mix(in srgb, var(--negative) 12%, white);
      color: var(--negative);
    }
  `,
})
export class AnwesenheitWahl {
  private readonly termine = inject(TerminService);
  private readonly meldung = inject(MeldungService);
  private readonly termineGeaendert = inject(TermineGeaendert);
  private readonly destroyRef = inject(DestroyRef);

  readonly termin = input.required<Termin>();
  /** Auch wenn jemand anderer den Termin inzwischen geändert hat: Dann ist neu zu laden. */
  readonly geaendert = output<void>();

  protected readonly werte: Anwesenheit[] = ['Erschienen', 'Nicht erschienen'];
  /** Der zuletzt gespeicherte Stand. */
  private readonly stand = linkedSignal(() => this.termin());
  protected readonly gewaehlt = computed(() => this.stand().anwesenheit);
  private readonly speichert = signal(false);

  protected waehle(wert: Anwesenheit): void {
    if (this.speichert()) return;
    this.speichert.set(true);
    const vorher = this.gewaehlt();
    this.termine
      .setAnwesenheit(this.stand(), vorher === wert ? '' : wert)
      .pipe(finalize(() => this.speichert.set(false)))
      .subscribe((termin) => {
        if (termin) {
          this.stand.set(termin);
          this.meldung.zeige(MELDUNG[termin.anwesenheit], 'erfolg', {
            text: 'Rückgängig',
            tun: () => this.nimmZurueck(termin, vorher),
          });
        } else this.meldeKonflikt();
        // Fenster oder Seite können inzwischen zu sein.
        if (!this.destroyRef.destroyed) this.geaendert.emit();
      });
  }

  /** Aus der Meldung, da gibt es diese Knöpfe vielleicht nicht mehr. */
  private nimmZurueck(gespeichert: Termin, vorher: Anwesenheit | ''): void {
    this.termine.setAnwesenheit(gespeichert, vorher).subscribe((termin) => {
      if (termin) {
        this.stand.set(termin);
        this.meldung.zeige(MELDUNG[termin.anwesenheit]);
      } else this.meldeKonflikt();
      this.termineGeaendert.melde();
    });
  }

  private meldeKonflikt(): void {
    this.meldung.zeige(
      'Jemand hat den Termin inzwischen geändert. Bitte noch einmal ansehen.',
      'hinweis',
    );
  }
}
