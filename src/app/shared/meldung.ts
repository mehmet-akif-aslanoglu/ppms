import { Component, ElementRef, Injectable, Injector, effect, inject, signal } from '@angular/core';
import { LucideCircleCheck, LucideInfo, LucideX } from '@lucide/angular';
import { TPipe } from '../i18n/pipes';
import { Text } from '../i18n/sprache.service';
import { fokusAuf } from './fokus';

type MeldungsArt = 'erfolg' | 'hinweis';

/** Ein Knopf in der Meldung, z. B. „Rückgängig“. */
interface MeldungsKnopf {
  text: string;
  tun: () => void;
}

@Injectable({ providedIn: 'root' })
export class MeldungService {
  readonly meldung = signal<{ text: Text; art: MeldungsArt; knopf?: MeldungsKnopf } | null>(null);
  private uhr?: ReturnType<typeof setTimeout>;
  /** Solange der Zeiger oder der Fokus auf der Meldung ist, bleibt sie stehen. */
  private readonly gehalten = new Set<'zeiger' | 'fokus'>();

  /** Zeigt unten, bei einem offenen Fenster oben, kurz eine Meldung. Eine neue Meldung ersetzt die alte. */
  zeige(text: Text, art: MeldungsArt = 'erfolg', knopf?: MeldungsKnopf): void {
    this.meldung.set({ text, art, knopf });
    this.starteUhr();
  }

  drueckeKnopf(): void {
    const knopf = this.meldung()?.knopf;
    this.schliesse();
    knopf?.tun();
  }

  schliesse(): void {
    clearTimeout(this.uhr);
    this.gehalten.clear();
    this.meldung.set(null);
  }

  halte(wodurch: 'zeiger' | 'fokus'): void {
    this.gehalten.add(wodurch);
    clearTimeout(this.uhr);
  }

  /** Danach läuft die volle Zeit noch einmal. */
  lasse(wodurch: 'zeiger' | 'fokus'): void {
    if (this.gehalten.delete(wodurch)) this.starteUhr();
  }

  private starteUhr(): void {
    clearTimeout(this.uhr);
    const meldung = this.meldung();
    if (!meldung || this.gehalten.size) return;
    // Ein Hinweis ist länger zu lesen, und einen Knopf muss man noch erreichen.
    const dauer = Math.max(meldung.art === 'hinweis' ? 10_000 : 4500, meldung.knopf ? 8000 : 0);
    this.uhr = setTimeout(() => this.schliesse(), dauer);
  }
}

@Component({
  selector: 'app-meldung',
  imports: [TPipe, LucideCircleCheck, LucideInfo, LucideX],
  template: `
    <div role="status" popover="manual">
      @if (service.meldung(); as m) {
        <p
          (pointerenter)="service.halte('zeiger')"
          (pointerleave)="service.lasse('zeiger')"
          (focusin)="service.halte('fokus')"
          (focusout)="service.lasse('fokus')"
        >
          @if (m.art === 'erfolg') {
            <svg lucideCircleCheck></svg>
          } @else {
            <svg lucideInfo></svg>
          }
          <span>{{ m.text | t }}</span>
          @if (m.knopf; as k) {
            <button type="button" (click)="service.drueckeKnopf(); fokusAufSeite()">
              {{ k.text | t }}
            </button>
          }
          @if (m.art === 'hinweis') {
            <button
              type="button"
              class="zu"
              [attr.aria-label]="'Schließen' | t"
              (click)="service.schliesse(); fokusAufSeite()"
            >
              <svg lucideX></svg>
            </button>
          }
        </p>
      }
    </div>
  `,
  styles: `
    div {
      position: fixed;
      inset: var(--meldung-lage);
      z-index: 50;
      display: flex;
      justify-content: center;
      pointer-events: none;
      /* Die Vorgaben des Browsers für Popover aufheben. */
      width: auto;
      height: auto;
      margin: 0;
      padding: 0;
      border: 0;
      overflow: visible;
      background: none;
    }
    p {
      display: flex;
      align-items: center;
      gap: 8px;
      max-width: 100%;
      padding: 12px 20px;
      border-radius: var(--radius-feld);
      background: var(--text);
      box-shadow: var(--schatten-hoch);
      font-weight: 600;
      color: #fff;
      pointer-events: auto;
    }
    span {
      min-width: 0;
      overflow-wrap: anywhere;
    }
    svg {
      color: var(--accent-bright);
    }
    button {
      flex: none;
      min-height: 44px;
      margin: -10px -12px -10px 0;
      padding: 0 12px;
      border: 0;
      border-radius: var(--radius-innen);
      background: transparent;
      font-weight: 700;
      text-decoration: underline;
      color: var(--accent-bright);
    }
    button:focus-visible {
      outline-color: var(--accent-bright);
      outline-offset: -3px;
    }
    .zu {
      display: grid;
      place-items: center;
      width: 44px;
      padding: 0;
    }
    .zu svg {
      color: inherit;
    }
  `,
})
export class MeldungAnzeige {
  protected readonly service = inject(MeldungService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);

  constructor() {
    // Dialoge liegen in der obersten Ebene des Browsers. Als zuletzt geöffnetes Popover
    // erscheint die Meldung darüber, sonst wäre ein Fehler beim Speichern nicht zu sehen.
    effect(() => {
      const leiste = this.host.nativeElement.querySelector('div');
      if (!this.service.meldung() || !leiste?.showPopover) return;
      if (leiste.matches(':popover-open')) leiste.hidePopover();
      leiste.showPopover();
    });
  }

  /** Mit der Meldung verschwindet der gedrückte Knopf. Weiter geht es im Fenster oder oben auf der Seite. */
  protected fokusAufSeite(): void {
    fokusAuf(this.injector, () => {
      const fenster = [...document.querySelectorAll<HTMLElement>('cdk-dialog-container')].at(-1);
      if (fenster) return fenster;
      const titel = document.querySelector<HTMLElement>('main h1');
      const knopf = titel?.querySelector('button');
      if (titel && !knopf) titel.tabIndex = -1;
      return knopf ?? titel;
    });
  }
}
