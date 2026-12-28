import { ElementRef, Injector, Signal, effect, inject, signal } from '@angular/core';
import { fokusAuf } from '../../shared/fokus';

/**
 * Verschwindet eine Zeile, bekommt die nächste den Fokus, sonst die Liste (`tabindex="-1"`).
 * Mit Backend dauert das Neuladen einen Moment, deshalb wartet es, bis die Zeile wirklich weg ist.
 * `zeile` ist der CSS-Selektor für das, was in einer Zeile den Fokus bekommt.
 */
export function zeilenFokus(ids: Signal<string[]>, zeile: string) {
  const injector = inject(Injector);
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  const weg = signal<{ id: string; stelle: number } | null>(null);
  effect(() => {
    const w = weg();
    const da = ids();
    if (!w || da.includes(w.id)) return;
    weg.set(null);
    fokusAuf(
      injector,
      () =>
        host.querySelectorAll<HTMLElement>(zeile)[Math.min(w.stelle, da.length - 1)] ??
        host.querySelector<HTMLElement>('ul[tabindex]'),
    );
  });
  /** Aufrufen, sobald feststeht, dass die Zeile verschwindet. */
  return (id: string, stelle: number): void => weg.set({ id, stelle });
}
