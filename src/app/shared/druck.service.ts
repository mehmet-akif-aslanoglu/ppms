import { Injectable, Injector, afterNextRender, inject, signal } from '@angular/core';
import { Antrag } from '../core/antrag';

/**
 * Solange hier ein Antrag liegt, druckt der Browser nur dieses Blatt (siehe @media print in styles.css).
 * Das gilt auch, wenn jemand Strg+P drückt.
 */
@Injectable({ providedIn: 'root' })
export class DruckService {
  private readonly injector = inject(Injector);
  readonly antrag = signal<Antrag | null>(null);

  /** Öffnet den Druckdialog, sobald das Blatt fertig im Dokument steht. */
  drucke(): void {
    afterNextRender({ read: () => window.print() }, { injector: this.injector });
  }

  /** Druckt einen Antrag und räumt danach wieder auf. */
  druckeEinmal(antrag: Antrag): void {
    this.antrag.set(antrag);
    window.addEventListener('afterprint', () => this.antrag.set(null), { once: true });
    this.drucke();
  }
}
