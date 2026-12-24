import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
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
import { AuthService, Statistik, StatsService } from '../../core/services';
import { formatGanzeEuro, formatZahl } from '../../core/zahlen';
import { SatzPipe, TPipe, ZahlPipe } from '../../i18n/pipes';
import { SpracheService, Text } from '../../i18n/sprache.service';
import { Kopfleiste } from '../../layout/kopfleiste';
import { NachrichtenStand } from '../../shared/nachrichten-stand';
import { Arbeitstag } from './arbeitstag';
import { ThemenDiagramm } from './themen-diagramm';

const QUELLEN_FARBEN = ['#35c2d1', '#f2b544', '#ef7b5c', '#5b93d6', '#7db86a', '#d77fa6'];

@Component({
  selector: 'app-uebersicht',
  imports: [
    Kopfleiste,
    Arbeitstag,
    ThemenDiagramm,
    TPipe,
    SatzPipe,
    ZahlPipe,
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
  protected readonly euro = formatGanzeEuro;
  protected readonly jahr = jahrVon(heute());

  protected readonly statistik = toSignal(inject(StatsService).overview());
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

  /** Balkenlänge im Vergleich zur häufigsten Art. */
  protected readonly arten = computed(() => {
    const arten = this.statistik()?.arten ?? [];
    const max = Math.max(...arten.map((a) => a.anzahl));
    return arten.map((a) => ({ ...a, breite: (a.anzahl / max) * 100 }));
  });

  protected readonly quellen = computed(() => {
    const quellen = this.statistik()?.quellen ?? [];
    const summe = quellen.reduce((s, q) => s + q.anzahl, 0);
    return quellen.map((q, i) => ({
      ...q,
      farbe: QUELLEN_FARBEN[i],
      prozent: this.sprache.prozent(q.anzahl / summe),
    }));
  });

  private bildeKennzahlen(s: Statistik) {
    const jahr = this.jahr;
    const vorjahr = jahr - 1;
    const gegenVorjahr = (wert: number, vorher: number): { zusatz: Text; gut: boolean } => ({
      zusatz: {
        satz: 'prozentVs',
        werte: { prozent: this.sprache.prozent(wert / vorher - 1, true), jahr: vorjahr },
      },
      gut: wert >= vorher,
    });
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
          werte: { n: formatZahl(Math.abs(mehr)), jahr: vorjahr },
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
