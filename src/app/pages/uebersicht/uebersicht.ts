import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  LucideChevronRight,
  LucideDynamicIcon,
  LucideLayoutDashboard,
  LucideMessageSquare,
  LucideMessagesSquare,
  LucideUserPlus,
  LucideUsers,
  LucideWallet,
} from '@lucide/angular';
import { jahrVon } from '../../core/datum';
import { heute } from '../../core/heute';
import { AuthService, Statistik } from '../../core/services';
import { formatGanzeEuro, formatZahl } from '../../core/zahlen';
import { SatzPipe, TPipe } from '../../i18n/pipes';
import { SpracheService, Text } from '../../i18n/sprache.service';
import { Kopfleiste } from '../../layout/kopfleiste';
import { Ladefehler } from '../../shared/ladefehler';
import { NachrichtenStand } from '../../shared/nachrichten-stand';
import { ladeStatistik } from '../../shared/statistik';
import { Arbeitstag } from './arbeitstag';

@Component({
  selector: 'app-uebersicht',
  imports: [
    Kopfleiste,
    Arbeitstag,
    Ladefehler,
    TPipe,
    SatzPipe,
    RouterLink,
    LucideDynamicIcon,
    LucideChevronRight,
    LucideMessageSquare,
  ],
  templateUrl: './uebersicht.html',
  styleUrl: './uebersicht.css',
})
export class Uebersicht {
  private readonly sprache = inject(SpracheService);
  private readonly sitzung = inject(AuthService).sitzung;

  protected readonly nachrichten = inject(NachrichtenStand);
  protected readonly icon = LucideLayoutDashboard;
  protected readonly jahr = jahrVon(heute());

  private readonly zahlen = ladeStatistik();
  protected readonly statistik = this.zahlen.statistik;
  protected readonly nochmal = this.zahlen.nochmal;
  protected readonly vorname = computed(() => this.sitzung()?.name.split(' ')[0] ?? '');
  protected readonly stand = computed((): Text => ({
    satz: 'stand',
    werte: {
      monat: this.sprache.monat(heute()),
      jahr: this.jahr,
      datum: this.sprache.datumLang(heute()),
    },
  }));

  protected readonly kennzahlen = computed(() => {
    const s = this.statistik();
    return s ? this.bildeKennzahlen(s) : [];
  });

  private bildeKennzahlen(s: Statistik) {
    const jahr = this.jahr;
    // Das Vorjahr zählt nur bis zum selben Tag, am 29.02. bis zum 28.02.
    const tag = heute().slice(0, 6);
    const datum = `${tag === '29.02.' ? '28.02.' : tag}${jahr - 1}`;
    const gegenVorjahr = (wert: number, vorher: number) =>
      vorher
        ? {
            zusatz: {
              satz: 'prozentVs',
              werte: { prozent: this.sprache.prozent(wert / vorher - 1, true), datum },
            } as Text,
            gut: wert >= vorher,
          }
        : // Gegen null gibt es keinen Prozentwert.
          { zusatz: { satz: 'ohneVergleich', werte: { datum } } as Text, gut: true, neutral: true };
    const mehr = s.neue - s.neueVorjahr;

    return [
      {
        titel: 'Mitglieder' as Text,
        wert: formatZahl(s.mitglieder),
        zusatz: {
          satz: 'plusImMonat',
          werte: { n: formatZahl(s.mitgliederImMonat), monat: this.sprache.monat(heute()) },
        } as Text,
        gut: true,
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
        zusatz: {
          satz: mehr < 0 ? 'wenigerAls' : 'mehrAls',
          werte: { n: formatZahl(Math.abs(mehr)), datum },
        } as Text,
        gut: mehr >= 0,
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
  }
}
