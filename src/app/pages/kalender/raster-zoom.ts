import { DestroyRef, Directive, ElementRef, inject, signal } from '@angular/core';

/** Höhe einer Minute in px. Bei 2 haben 15 Minuten Platz für eine Zeile. */
const KLEINSTE = 2;
const GROESSTE = 6;

/** Bleibt beim Blättern und beim Wechsel der Ansicht bestehen, nach dem Neuladen gilt wieder die Ausgangsgröße. */
let gemerkt = KLEINSTE;

/** Eine Stelle im Raster: Spalte, Lage darin von 0 bis 1 und Minuten seit Beginn des Rasters. */
interface Stelle {
  spalte: Element;
  anteil: number;
  minute: number;
  /** Abstand in px zur ersten Stunde, wenn die Stelle darüber liegt. Er wächst nicht mit. */
  darueber: number;
}

interface Ziel {
  pxProMinute: number;
  x: number;
  y: number;
  /** Diese Stelle soll danach bei x und y liegen. Ohne Angabe die, die jetzt dort liegt. */
  stelle?: Stelle;
}

/**
 * Zoom im Zeitraster: mit zwei Fingern, Strg und Mausrad, am Trackpad oder über die Knöpfe.
 * Geändert wird nur die CSS-Variable --px, den Rest rechnet raster.css. Deshalb hängen die Gesten
 * direkt am Element und lösen in Angular nichts aus.
 */
@Directive({ selector: '[appRasterZoom]', exportAs: 'rasterZoom' })
export class RasterZoom {
  private readonly raster = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  readonly amKleinsten = signal(false);
  readonly amGroessten = signal(false);

  private pxProMinute = gemerkt;
  /** Wird im nächsten Bild gezeichnet, auch wenn bis dahin mehrere Bewegungen kommen. */
  private ziel: Ziel | null = null;
  private bild = 0;
  private geste: { abstand: number; pxProMinute: number; stelle: Stelle } | null = null;
  /** Von hier aus gesetzte seitliche Lage. Das Scroll-Ereignis dazu darf nichts mehr auslösen. */
  private readonly gesetzt = new WeakMap<Element, number>();

  constructor() {
    this.setze(gemerkt);

    const ende = new AbortController();
    const { signal } = ende;
    // Nicht passiv, sonst ließe sich der Zoom des Browsers nicht verhindern.
    const aktiv = { passive: false, signal };
    this.raster.addEventListener('wheel', (e) => this.beiRad(e), aktiv);
    this.raster.addEventListener('touchstart', (e) => this.beiBeruehrung(e), aktiv);
    this.raster.addEventListener('touchmove', (e) => this.beiBewegung(e), aktiv);
    this.raster.addEventListener('touchend', (e) => this.beiEnde(e), aktiv);
    this.raster.addEventListener('touchcancel', (e) => this.beiEnde(e), aktiv);
    // Scroll-Ereignisse steigen nicht auf, daher capture.
    this.raster.addEventListener('scroll', (e) => this.beiSeitlich(e.target as Element), {
      capture: true,
      passive: true,
      signal,
    });
    inject(DestroyRef).onDestroy(() => {
      ende.abort();
      cancelAnimationFrame(this.bild);
    });
  }

  /** Eine Stufe größer (1) oder kleiner (-1). Die oberste sichtbare Uhrzeit bleibt stehen. */
  stufe(richtung: 1 | -1): void {
    const { pxProMinute } = this;
    const { left, width } = this.raster.getBoundingClientRect();
    this.zeichne({
      pxProMinute: richtung > 0 ? Math.floor(pxProMinute) + 1 : Math.ceil(pxProMinute) - 1,
      x: left + width / 2,
      y: 0,
    });
  }

  // ---------- Gesten ----------

  /** Auch das Auseinanderziehen am Trackpad kommt als Mausrad mit Strg an. */
  private beiRad(e: WheelEvent): void {
    if (!e.ctrlKey) return;
    e.preventDefault();
    // Eine Raste am Mausrad ist viel größer als ein Schritt am Trackpad, Firefox zählt in Zeilen.
    const weg = e.deltaMode ? Math.sign(e.deltaY) * 25 : Math.min(Math.max(e.deltaY, -25), 25);
    const bisher = this.ziel?.pxProMinute ?? this.pxProMinute;
    this.plane({
      pxProMinute: begrenzt(bisher * Math.exp(-weg / 100)),
      x: e.clientX,
      y: e.clientY,
    });
  }

  private beiBeruehrung(e: TouchEvent): void {
    this.geste = null;
    if (e.touches.length !== 2) return;
    if (e.cancelable) e.preventDefault();
    const { x, y, abstand } = finger(e);
    this.geste = { abstand, pxProMinute: this.pxProMinute, stelle: this.stelleBei(x, y) };
  }

  private beiBewegung(e: TouchEvent): void {
    if (!this.geste || e.touches.length !== 2) return;
    if (e.cancelable) e.preventDefault();
    const { x, y, abstand } = finger(e);
    const { pxProMinute, stelle } = this.geste;
    this.plane({ pxProMinute: (pxProMinute * abstand) / this.geste.abstand, x, y, stelle });
  }

  /** Ein Zoom, der auf einem Termin endet, soll ihn nicht öffnen. */
  private beiEnde(e: TouchEvent): void {
    if (this.geste && e.cancelable) e.preventDefault();
    this.geste = null;
  }

  // ---------- Zeichnen ----------

  private plane(ziel: Ziel): void {
    this.ziel = ziel;
    this.bild ||= requestAnimationFrame(() => {
      this.bild = 0;
      if (this.ziel) this.zeichne(this.ziel);
      this.ziel = null;
    });
  }

  private zeichne({ pxProMinute, x, y, stelle = this.stelleBei(x, y) }: Ziel): void {
    this.setze(pxProMinute);
    const { left, width, top } = stelle.spalte.getBoundingClientRect();
    this.spaltenfeld().scrollLeft += left + stelle.anteil * width - x;
    const yJetzt = top + stelle.minute * this.pxProMinute - stelle.darueber;
    window.scrollBy(0, yJetzt - this.unterKopf(y));
  }

  private setze(pxProMinute: number): void {
    gemerkt = this.pxProMinute = begrenzt(pxProMinute);
    this.raster.style.setProperty('--px', `${gemerkt}px`);
    this.amKleinsten.set(gemerkt === KLEINSTE);
    this.amGroessten.set(gemerkt === GROESSTE);
  }

  private stelleBei(x: number, y: number): Stelle {
    const feld = this.spaltenfeld().getBoundingClientRect();
    const xImFeld = Math.min(Math.max(x, feld.left), feld.right - 1);
    const spalten = [...this.raster.querySelectorAll('.spalte')];
    const spalte =
      spalten.find((s) => s.getBoundingClientRect().right > xImFeld) ?? spalten.at(-1)!;
    const { left, width, top } = spalte.getBoundingClientRect();
    const abBeginn = this.unterKopf(y) - top;
    return {
      spalte,
      anteil: (xImFeld - left) / width,
      minute: Math.max(abBeginn, 0) / this.pxProMinute,
      darueber: Math.max(-abBeginn, 0),
    };
  }

  /** Was unter dem stehenden Kopf liegt, ist nicht zu sehen. */
  private unterKopf(y: number): number {
    return Math.max(y, this.raster.querySelector('.kopf')!.getBoundingClientRect().bottom);
  }

  private spaltenfeld(): Element {
    return this.raster.querySelector('.koerper .seitlich')!;
  }

  // ---------- Seitlich scrollen ----------

  /** Kopf und Spalten scrollen gemeinsam zur Seite. */
  private beiSeitlich(bewegt: Element): void {
    if (this.gesetzt.get(bewegt) === bewegt.scrollLeft) return;
    this.gesetzt.delete(bewegt);
    for (const anderes of this.raster.querySelectorAll('.seitlich')) {
      if (anderes === bewegt || anderes.scrollLeft === bewegt.scrollLeft) continue;
      anderes.scrollLeft = bewegt.scrollLeft;
      this.gesetzt.set(anderes, anderes.scrollLeft);
    }
  }
}

const begrenzt = (px: number): number => Math.min(Math.max(px, KLEINSTE), GROESSTE);

/** Mitte und Abstand der beiden Finger. */
function finger({ touches: [a, b] }: TouchEvent): { x: number; y: number; abstand: number } {
  return {
    x: (a.clientX + b.clientX) / 2,
    y: (a.clientY + b.clientY) / 2,
    abstand: Math.max(Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), 1),
  };
}
