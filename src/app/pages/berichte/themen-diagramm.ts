import { Component, ElementRef, computed, inject, input, signal } from '@angular/core';
import { TOPICS, Topic } from '../../core/models';
import { TPipe, ZahlPipe } from '../../i18n/pipes';

/** So viele gleich große Schritte hat die Achse. */
const SCHRITTE = 7;

/** Der kleinste runde Schritt (1, 2, 5, 10, 20, 50 …), mit dem die Achse bis zum größten Wert reicht. */
function schrittFuer(groesste: number): number {
  for (let zehner = 1; ; zehner *= 10) {
    for (const schritt of [zehner, 2 * zehner, 5 * zehner]) {
      if (schritt * SCHRITTE >= groesste) return schritt;
    }
  }
}

/** „Wer berät was“: gestapelte Balken pro Berater:in. Mit den Pfeiltasten kommt man von Teil zu Teil. */
@Component({
  selector: 'app-themen-diagramm',
  imports: [TPipe, ZahlPipe],
  templateUrl: './themen-diagramm.html',
  styleUrl: './themen-diagramm.css',
})
export class ThemenDiagramm {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly berater = input.required<{ name: string; values: number[] }[]>();
  readonly summen = input.required<{ name: Topic; anzahl: number }[]>();

  protected readonly themen = TOPICS;

  protected readonly zeilen = computed(() =>
    this.berater().map(({ name, values }) => ({
      name,
      summe: values.reduce((s, n) => s + n, 0),
      teile: values.map((anzahl, i) => ({ thema: TOPICS[i], anzahl })).filter((t) => t.anzahl > 0),
    })),
  );

  private readonly schritt = computed(() =>
    schrittFuer(Math.max(0, ...this.zeilen().map((z) => z.summe))),
  );
  protected readonly max = computed(() => this.schritt() * SCHRITTE);
  protected readonly achse = computed(() =>
    Array.from({ length: SCHRITTE + 1 }, (_, i) => i * this.schritt()),
  );

  /** Nur ein Teil ist mit Tab erreichbar, sonst wären es 35 Stationen. */
  protected readonly fokus = signal({ zeile: 0, teil: 0 });

  protected taste(e: KeyboardEvent, zeile: number, teil: number): void {
    const [dz, dt] =
      { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[e.key] ?? [];
    if (dz === undefined || dt === undefined) return;
    e.preventDefault();
    const zeilen = this.zeilen();
    const z = Math.min(Math.max(zeile + dz, 0), zeilen.length - 1);
    const t = Math.min(Math.max(teil + dt, 0), zeilen[z].teile.length - 1);
    this.fokus.set({ zeile: z, teil: t });
    this.host.nativeElement.querySelector<HTMLElement>(`[data-teil="${z}-${t}"]`)?.focus();
  }
}
