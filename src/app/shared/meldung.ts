import { Component, Injectable, inject, signal } from '@angular/core';
import { LucideCircleCheck, LucideInfo } from '@lucide/angular';
import { TPipe } from '../i18n/pipes';
import { Text } from '../i18n/sprache.service';

type MeldungsArt = 'erfolg' | 'hinweis';

@Injectable({ providedIn: 'root' })
export class MeldungService {
  readonly meldung = signal<{ text: Text; art: MeldungsArt } | null>(null);
  private uhr?: ReturnType<typeof setTimeout>;

  /** Zeigt unten kurz eine Meldung. Eine neue Meldung ersetzt die alte. */
  zeige(text: Text, art: MeldungsArt = 'erfolg'): void {
    clearTimeout(this.uhr);
    this.meldung.set({ text, art });
    this.uhr = setTimeout(() => this.meldung.set(null), 4500);
  }
}

@Component({
  selector: 'app-meldung',
  imports: [TPipe, LucideCircleCheck, LucideInfo],
  template: `
    <div role="status">
      @if (service.meldung(); as m) {
        <p>
          @if (m.art === 'erfolg') {
            <svg lucideCircleCheck></svg>
          } @else {
            <svg lucideInfo></svg>
          }
          {{ m.text | t }}
        </p>
      }
    </div>
  `,
  styles: `
    div {
      position: fixed;
      inset: auto 16px calc(var(--tab-leiste) + var(--meldung-abstand));
      z-index: 50;
      display: flex;
      justify-content: center;
      pointer-events: none;
    }
    p {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 12px 20px;
      border-radius: var(--radius-feld);
      background: var(--text);
      box-shadow: var(--schatten-hoch);
      font-weight: 600;
      color: #fff;
    }
    svg {
      color: var(--accent-bright);
    }
  `,
})
export class MeldungAnzeige {
  protected readonly service = inject(MeldungService);
}
