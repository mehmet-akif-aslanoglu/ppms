import { Component, computed, input } from '@angular/core';

/**
 * Symbol nach Art der Datei. Eigene Zeichnungen (aus Lucide, ISC-Lizenz), weil jedes weitere
 * Icon aus @lucide/angular im Startpaket landet.
 */
const BLATT = 'M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7ZM14 2v4a2 2 0 0 0 2 2h4';

@Component({
  selector: 'app-datei-symbol',
  template: `
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="1.75"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      <path [attr.d]="pfad()" />
    </svg>
  `,
  styles: `
    :host {
      display: flex;
      flex: none;
      color: var(--accent);
    }
  `,
})
export class DateiSymbol {
  readonly dateityp = input.required<string>();

  protected readonly pfad = computed(() => {
    const art = this.dateityp();
    // Bild
    if (art.startsWith('image/')) {
      return 'M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2ZM11 9a2 2 0 1 1-4 0 2 2 0 0 1 4 0M21 15l-3.1-3.1a2 2 0 0 0-2.8 0L6 21';
    }
    // Tabelle
    if (/sheet|excel/.test(art)) return `${BLATT}M8 13h8M8 17h8M12 11v8`;
    // Präsentation
    if (/presentation|powerpoint/.test(art))
      return 'M2 3h20M21 3v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V3M7 21l5-5 5 5';
    // Text
    return `${BLATT}M10 9H8M16 13H8M16 17H8`;
  });
}
