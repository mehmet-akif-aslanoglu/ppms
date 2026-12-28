import { Injector, afterNextRender } from '@angular/core';

/**
 * Verschwindet, was gerade den Fokus hat, fiele er auf die ganze Seite zurück. Dann bekommt ihn nach
 * dem nächsten Zeichnen das Ziel. Steht er schon woanders, bleibt er dort.
 */
export function fokusAuf(injector: Injector, ziel: () => HTMLElement | null | undefined): void {
  afterNextRender(
    () => {
      const aktiv = document.activeElement;
      if (!aktiv || aktiv === document.body) ziel()?.focus({ preventScroll: true });
    },
    { injector },
  );
}
