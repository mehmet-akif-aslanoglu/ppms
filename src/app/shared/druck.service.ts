import {
  ApplicationRef,
  Injectable,
  Injector,
  Type,
  afterNextRender,
  createComponent,
  effect,
  inject,
  signal,
} from '@angular/core';
import { Antrag } from '../core/antrag';
import { Vereinsangaben } from '../core/models';
import { VereinService } from '../core/services';

/**
 * Solange hier ein Antrag liegt, druckt der Browser nur dieses Blatt (siehe @media print in styles.css).
 * Das gilt auch, wenn jemand Strg+P drückt.
 */
@Injectable({ providedIn: 'root' })
export class DruckService {
  private readonly injector = inject(Injector);
  private readonly app = inject(ApplicationRef);
  private readonly vereinService = inject(VereinService);
  readonly antrag = signal<Antrag | null>(null);
  /** Steht auf der Datenschutzseite des Antrags. */
  readonly verein = signal<Vereinsangaben | null>(null);
  /** Das Blatt zum Antrag. Es wird erst geladen, wenn man es braucht, damit die Seite schneller da ist. */
  readonly blatt = signal<Type<unknown> | null>(null);
  private laedt?: Promise<void>;
  /** Sperrt den Knopf, solange ein Blatt vorbereitet wird. */
  private bereitetVor = false;
  /** Entfernt das zuletzt gedruckte Blatt. Manche Handy-Browser melden das Ende des Druckens nicht. */
  private blattEntfernen = (): void => {};

  constructor() {
    effect(() => {
      if (this.antrag()) void this.ladeBlatt();
    });
  }

  private ladeBlatt(): Promise<void> {
    return (this.laedt ??= import('./antragsblatt').then(
      (m) => this.blatt.set(m.Antragsblatt),
      (fehler) => {
        this.laedt = undefined; // Beim nächsten Mal noch einmal versuchen.
        throw fehler;
      },
    ));
  }

  /** Lädt die Angaben zum Verein beim ersten Mal. Gelingt das nicht, wird auch nicht gedruckt. */
  mitVerein(dann: () => void): void {
    if (this.verein()) return dann();
    this.vereinService.angaben().subscribe((verein) => {
      this.verein.set(verein);
      dann();
    });
  }

  /** Öffnet den Druckdialog, sobald der Antrag fertig im Dokument steht. */
  drucke(): void {
    const drucken = async () => {
      await this.bereit(document.querySelector('.druckbereich'));
      window.print();
    };
    this.mitVerein(
      () =>
        void this.ladeBlatt().then(() =>
          afterNextRender({ read: () => void drucken() }, { injector: this.injector }),
        ),
    );
  }

  /** Druckt einen Antrag und räumt danach wieder auf. */
  druckeEinmal(antrag: Antrag): void {
    this.mitVerein(() => {
      this.blattEntfernen();
      this.antrag.set(antrag);
      window.addEventListener('afterprint', () => this.antrag.set(null), { once: true });
      this.drucke();
    });
  }

  /** Ohne das Laden vorab fehlten Schriften und Bilder, die der Bildschirm noch nicht gebraucht hat. */
  private async bereit(blatt: Element | null): Promise<void> {
    await Promise.allSettled([
      ...[400, 600, 700, 800].map((staerke) =>
        document.fonts.load(`${staerke} 16px Inter`, blatt?.textContent ?? ''),
      ),
      ...[...(blatt?.querySelectorAll('img') ?? [])].map((bild) => bild.decode()),
    ]);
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
      await this.bereit(element);
      document.title = titel;
      window.addEventListener('afterprint', () => this.blattEntfernen(), { once: true });
      this.bereitetVor = false;
      window.print();
    };
    afterNextRender({ read: () => void drucken() }, { injector: this.injector });
  }
}
