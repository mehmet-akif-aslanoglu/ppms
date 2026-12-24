import { Component, input } from '@angular/core';
import { SatzPipe } from '../i18n/pipes';

/** Kleine runde Zahl für ungelesene Nachrichten. */
@Component({
  selector: 'app-ungelesen',
  imports: [SatzPipe],
  template: `
    <span aria-hidden="true">{{ anzahl() > 99 ? '99+' : anzahl() }}</span>
    <span class="nur-vorlesen">{{ 'ungelesen' | satz: { n: anzahl() } }}</span>
  `,
  styles: `
    :host {
      display: inline-flex;
      flex: none;
      align-items: center;
      justify-content: center;
      min-width: 24px;
      height: 24px;
      padding: 0 8px;
      border-radius: 12px;
      background: var(--accent);
      font-size: 15px;
      line-height: 20px;
      font-weight: 600;
      color: #fff;
    }
    /* Am Rand eines Symbols */
    :host(.am-symbol) {
      position: absolute;
      top: -4px;
      left: 28px;
      min-width: 20px;
      height: 20px;
      padding: 0 4px;
      box-shadow: 0 0 0 2px var(--card);
      font-size: 13px;
    }
  `,
})
export class Ungelesen {
  readonly anzahl = input.required<number>();
}
