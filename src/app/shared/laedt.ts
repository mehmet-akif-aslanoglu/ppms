import { Component } from '@angular/core';
import { TPipe } from '../i18n/pipes';

/** Steht statt der Daten, solange sie zum ersten Mal laden. Geht es schnell, blitzt nichts auf. */
@Component({
  selector: 'app-laedt',
  imports: [TPipe],
  template: `<p role="status">{{ 'Wird geladen …' | t }}</p>`,
  styles: `
    :host {
      display: block;
      padding: 24px 16px;
      text-align: center;
      color: var(--text-2);
    }
    p {
      animation: zeigen 0s 400ms backwards;
    }
    @keyframes zeigen {
      from {
        visibility: hidden;
      }
    }
  `,
})
export class Laedt {}
