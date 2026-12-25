import { Component, ElementRef, Injectable, effect, inject, signal } from '@angular/core';
import { LucideCircleCheck, LucideInfo } from '@lucide/angular';
import { TPipe } from '../i18n/pipes';
import { Text } from '../i18n/sprache.service';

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

  /** Zeigt unten kurz eine Meldung. Eine neue Meldung ersetzt die alte. */
  zeige(text: Text, art: MeldungsArt = 'erfolg', knopf?: MeldungsKnopf): void {
    clearTimeout(this.uhr);
    this.meldung.set({ text, art, knopf });
    // Mit Knopf bleibt sie länger, damit man ihn noch erreicht.
    this.uhr = setTimeout(() => this.meldung.set(null), knopf ? 8000 : 4500);
  }

  drueckeKnopf(): void {
    const knopf = this.meldung()?.knopf;
    clearTimeout(this.uhr);
    this.meldung.set(null);
    knopf?.tun();
  }
}

@Component({
  selector: 'app-meldung',
  imports: [TPipe, LucideCircleCheck, LucideInfo],
  template: `
    <div role="status" popover="manual">
      @if (service.meldung(); as m) {
        <p>
          @if (m.art === 'erfolg') {
            <svg lucideCircleCheck></svg>
          } @else {
            <svg lucideInfo></svg>
          }
          {{ m.text | t }}
          @if (m.knopf; as k) {
            <button type="button" (click)="service.drueckeKnopf()">{{ k.text | t }}</button>
          }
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
    button {
      min-height: 44px;
      margin: -10px -12px -10px 0;
      padding: 0 12px;
      border: 0;
      border-radius: var(--radius-innen);
      background: transparent;
      font-weight: 700;
      text-decoration: underline;
      color: var(--accent-bright);
      pointer-events: auto;
    }
  `,
})
export class MeldungAnzeige {
  protected readonly service = inject(MeldungService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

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
}
