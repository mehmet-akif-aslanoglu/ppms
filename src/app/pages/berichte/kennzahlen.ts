import { Component, computed, inject, input } from '@angular/core';
import {
  LucideDynamicIcon,
  LucideIcon,
  LucideMessagesSquare,
  LucideUserPlus,
  LucideUsers,
  LucideWallet,
} from '@lucide/angular';
import { jahrVon } from '../../core/datum';
import { heute } from '../../core/heute';
import { Statistik } from '../../core/services';
import { formatGanzeEuro, formatZahl } from '../../core/zahlen';
import { TPipe } from '../../i18n/pipes';
import { SpracheService, Text } from '../../i18n/sprache.service';

interface Kennzahl {
  titel: Text;
  wert: string;
  zusatz: Text;
  /** Weniger als im Vorjahr. */
  schlecht?: boolean;
  /** Weder mehr noch weniger. */
  neutral?: boolean;
  farbe: string;
  icon: LucideIcon;
}

/** Die vier Kacheln ganz oben auf der Seite „Berichte“. */
@Component({
  selector: 'app-kennzahlen',
  imports: [TPipe, LucideDynamicIcon],
  template: `
    <ul>
      @for (k of kennzahlen(); track $index) {
        <li class="karte" [style.background]="k.farbe">
          <span class="icon"><svg [lucideIcon]="k.icon"></svg></span>
          <span class="titel">{{ k.titel | t }}</span>
          <strong>{{ k.wert }}</strong>
          <span class="zusatz" [class.schlecht]="k.schlecht" [class.neutral]="k.neutral">
            {{ k.zusatz | t }}
          </span>
        </li>
      }
    </ul>
  `,
  styleUrl: './kennzahlen.css',
})
export class Kennzahlen {
  private readonly sprache = inject(SpracheService);
  private readonly jahr = jahrVon(heute());

  readonly statistik = input.required<Statistik>();

  protected readonly kennzahlen = computed((): Kennzahl[] => {
    const s = this.statistik();
    const jahr = this.jahr;
    // Das Vorjahr zählt nur bis zum selben Tag, am 29.02. bis zum 28.02.
    const tag = heute().slice(0, 6);
    const datum = `${tag === '29.02.' ? '28.02.' : tag}${jahr - 1}`;
    const gegenVorjahr = (wert: number, vorher: number) => {
      // Gegen null gibt es keinen Prozentwert.
      if (!vorher) {
        return { zusatz: { satz: 'ohneVergleich', werte: { datum } } as Text, neutral: true };
      }
      const anteil = Math.round((wert / vorher - 1) * 100) / 100;
      if (!anteil) {
        return { zusatz: { satz: 'gleichViel', werte: { datum } } as Text, neutral: true };
      }
      const werte = { prozent: this.sprache.prozent(Math.abs(anteil)), datum };
      return {
        zusatz: { satz: anteil > 0 ? 'prozentMehr' : 'prozentWeniger', werte } as Text,
        schlecht: anteil < 0,
      };
    };

    return [
      {
        titel: 'Mitglieder' as Text,
        wert: formatZahl(s.mitglieder),
        zusatz: {
          satz: 'plusImMonat',
          werte: { n: formatZahl(s.mitgliederImMonat), monat: this.sprache.monat(heute()) },
        } as Text,
        farbe: 'var(--kpi-mitglieder)',
        icon: LucideUsers,
      },
      {
        titel: { satz: 'beitraegeJahr', werte: { jahr } } as Text,
        wert: formatGanzeEuro(s.beitraege),
        ...gegenVorjahr(s.beitraege, s.beitraegeVorjahr),
        farbe: 'var(--kpi-beitraege)',
        icon: LucideWallet,
      },
      {
        titel: { satz: 'neueJahr', werte: { jahr } } as Text,
        wert: formatZahl(s.neue),
        ...gegenVorjahr(s.neue, s.neueVorjahr),
        farbe: 'var(--kpi-neue)',
        icon: LucideUserPlus,
      },
      {
        titel: { satz: 'beratungenJahr', werte: { jahr } } as Text,
        wert: formatZahl(s.beratungen),
        ...gegenVorjahr(s.beratungen, s.beratungenVorjahr),
        farbe: 'var(--kpi-beratungen)',
        icon: LucideMessagesSquare,
      },
    ];
  });
}
