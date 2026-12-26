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
import { BehaviorSubject, catchError, defaultIfEmpty, of, switchMap } from 'rxjs';
import { jahrVon } from '../../core/datum';
import { heute } from '../../core/heute';
import { AuthService, Statistik, StatsService } from '../../core/services';
import { formatGanzeEuro, formatZahl } from '../../core/zahlen';
import { SatzPipe, TPipe } from '../../i18n/pipes';
import { SpracheService, Text } from '../../i18n/sprache.service';
import { Kopfleiste } from '../../layout/kopfleiste';
import { Ladefehler } from '../../shared/ladefehler';
import { NachrichtenStand } from '../../shared/nachrichten-stand';
import { Arbeitstag } from './arbeitstag';

@Component({
  selector: 'app-uebersicht',
  imports: [
    Kopfleiste,
    Arbeitstag,
    TPipe,
    SatzPipe,
    RouterLink,
    LucideDynamicIcon,
    LucideChevronRight,
    LucideMessageSquare,
    Ladefehler,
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

  private readonly stats = inject(StatsService);
  /** Meldet „Noch einmal versuchen“. */
  private readonly ladeStand = new BehaviorSubject<void>(undefined);
  /** undefined, solange geladen wird, und null, wenn das Laden gescheitert ist. */
  protected readonly statistik = toSignal(
    this.ladeStand.pipe(
      switchMap(() =>
        this.stats.overview().pipe(
          // Bei einem Ausfall endet das Laden ohne Wert.
          catchError(() => of(null)),
          defaultIfEmpty(null),
        ),
      ),
    ),
  );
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

  protected ladeKennzahlen(): void {
    this.ladeStand.next();
  }

  private bildeKennzahlen(s: Statistik) {
    const jahr = this.jahr;
    const vorjahr = jahr - 1;
    const gegenVorjahr = (wert: number, vorher: number): { zusatz: Text | null; gut: boolean } => ({
      // Ohne Zahlen im Vorjahr gibt es nichts zu vergleichen.
      zusatz: vorher
        ? {
            satz: 'prozentVs',
            werte: { prozent: this.sprache.prozent(wert / vorher - 1, true), jahr: vorjahr },
          }
        : null,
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
