import { Component, effect, inject } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterOutlet } from '@angular/router';
import { SpracheService } from '../../../src/app/i18n/sprache.service';
import { Sprachumschalter } from '../../../src/app/shared/sprachumschalter';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, Sprachumschalter],
  host: { class: 'spalte' },
  template: `
    <header class="kopf">
      <img src="logo-perspektive.png" alt="Perspektive" width="1024" height="191" />
      <app-sprachumschalter />
    </header>
    <main><router-outlet /></main>
  `,
})
export class App {
  constructor() {
    const titel = inject(Title);
    const sprache = inject(SpracheService);
    effect(() => titel.setTitle(`${sprache.t('Termin buchen')} – Perspektive`));
  }
}
