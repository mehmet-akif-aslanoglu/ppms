import {
  ApplicationRef,
  Injectable,
  Injector,
  Type,
  afterNextRender,
  createComponent,
  inject,
  signal,
} from '@angular/core';
import { Antrag } from '../core/antrag';

/**
 * Solange hier ein Antrag liegt, druckt der Browser nur dieses Blatt (siehe @media print in styles.css).
 * Das gilt auch, wenn jemand Strg+P drückt.
 */
@Injectable({ providedIn: 'root' })
export class DruckService {
  private readonly injector = inject(Injector);
  private readonly app = inject(ApplicationRef);
  readonly antrag = signal<Antrag | null>(null);
  /** Sperrt den Knopf, solange ein Blatt vorbereitet wird. */
  private bereitetVor = false;
  /** Entfernt das zuletzt gedruckte Blatt. Manche Handy-Browser melden das Ende des Druckens nicht. */
  private blattEntfernen = (): void => {};

  /** Öffnet den Druckdialog, sobald das Blatt fertig im Dokument steht. */
  drucke(): void {
    afterNextRender({ read: () => window.print() }, { injector: this.injector });
  }

  /** Druckt einen Antrag und räumt danach wieder auf. */
  druckeEinmal(antrag: Antrag): void {
    this.blattEntfernen();
    this.antrag.set(antrag);
    window.addEventListener('afterprint', () => this.antrag.set(null), { once: true });
    this.drucke();
  }

  /**
   * Druckt ein mehrseitiges Blatt, dessen Komponente die Klasse „druckblatt“ trägt.
   * Es hängt nur währenddessen im Dokument. Den Titel schlägt der Browser als Dateinamen vor.
   */
  druckeBlatt(komponente: Type<unknown>, eingaben: Record<string, unknown>, titel: string): void {
    if (this.bereitetVor) return;
    this.bereitetVor = true;
    this.blattEntfernen();
    const blatt = createComponent(komponente, { environmentInjector: this.app.injector });
    for (const [name, wert] of Object.entries(eingaben)) blatt.setInput(name, wert);
    const element: HTMLElement = blatt.location.nativeElement;
    document.body.append(element);
    this.app.attachView(blatt.hostView);

    const bisherigerTitel = document.title;
    this.blattEntfernen = () => {
      this.blattEntfernen = () => {};
      blatt.destroy();
      document.title = bisherigerTitel;
    };
    const drucken = async () => {
      // Ohne das Laden vorab fehlten Schriftdateien, die der Bildschirm noch nicht gebraucht hat.
      await Promise.allSettled(
        [400, 600, 800].map((staerke) =>
          document.fonts.load(`${staerke} 16px Nunito`, element.textContent),
        ),
      );
      document.title = titel;
      window.addEventListener('afterprint', () => this.blattEntfernen(), { once: true });
      this.bereitetVor = false;
      window.print();
    };
    afterNextRender({ read: () => void drucken() }, { injector: this.injector });
  }
}
