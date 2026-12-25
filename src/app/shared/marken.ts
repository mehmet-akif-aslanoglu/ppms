import { Component, computed, inject, input } from '@angular/core';
import { letzteVierJahre, markeFuer } from '../core/beitraege';
import { Member } from '../core/models';
import { SpracheService } from '../i18n/sprache.service';

const TEXT = {
  bezahlt: 'bezahlt',
  teilweise: 'teilweise bezahlt',
  offen: 'offen',
  'vor-eintritt': 'vor Eintritt',
};

/** Die vier kleinen Beitragsmarken in der Mitgliederliste. */
@Component({
  selector: 'app-marken',
  host: { role: 'img', '[attr.aria-label]': 'beschreibung()' },
  template: `
    @for (m of marken(); track m.jahr) {
      <span class="marke-klein" [class]="m.status" [title]="m.text"></span>
    }
  `,
  styles: `
    :host {
      display: flex;
      gap: 4px;
    }
  `,
})
export class Marken {
  private readonly sprache = inject(SpracheService);
  readonly member = input.required<Member>();

  protected readonly marken = computed(() =>
    letzteVierJahre().map((jahr) => {
      const status = markeFuer(this.member(), jahr);
      return { jahr, status, text: `${jahr}: ${this.sprache.t(TEXT[status])}` };
    }),
  );
  protected readonly beschreibung = computed(() =>
    this.marken()
      .map((m) => m.text)
      .join(', '),
  );
}
