import { Component, inject } from '@angular/core';
import { TPipe } from '../i18n/pipes';
import { Sprache } from '../i18n/saetze';
import { SpracheService } from '../i18n/sprache.service';

@Component({
  selector: 'app-sprachumschalter',
  imports: [TPipe],
  template: `
    <div class="segment" role="radiogroup" [attr.aria-label]="'Sprache' | t">
      @for (s of sprachen; track s.code) {
        <label>
          <input
            type="radio"
            name="sprache"
            [attr.aria-label]="s.name"
            [checked]="service.sprache() === s.code"
            (change)="service.sprache.set(s.code)"
          />
          <span>{{ s.code.toUpperCase() }}</span>
        </label>
      }
    </div>
  `,
  styles: `
    :host {
      display: block;
    }
  `,
})
export class Sprachumschalter {
  protected readonly service = inject(SpracheService);
  protected readonly sprachen: { code: Sprache; name: string }[] = [
    { code: 'de', name: 'Deutsch' },
    { code: 'tr', name: 'Türkçe' },
  ];
}
