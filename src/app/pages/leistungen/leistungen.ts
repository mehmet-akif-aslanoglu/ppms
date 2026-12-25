import { Component, computed, inject, signal } from '@angular/core';
import { Dialog } from '@angular/cdk/dialog';
import { LucideClipboardList, LucideGlobe, LucidePencil, LucidePlus } from '@lucide/angular';
import { tap } from 'rxjs';
import { LEISTUNGSGRUPPEN, Leistung, topicColor } from '../../core/models';
import { AuthService, LeistungService } from '../../core/services';
import { SatzPipe, TPipe, ZahlPipe } from '../../i18n/pipes';
import { SpracheService } from '../../i18n/sprache.service';
import { Kopfleiste } from '../../layout/kopfleiste';
import { DIALOG } from '../../shared/dialoge';
import { MeldungService } from '../../shared/meldung';
import { LeistungDialog, LeistungDialogDaten } from './leistung-dialog';

/** Übersicht der Leistungen: was der Verein anbietet und wie lange es dauert. */
@Component({
  selector: 'app-leistungen',
  imports: [Kopfleiste, TPipe, SatzPipe, ZahlPipe, LucideGlobe, LucidePencil, LucidePlus],
  template: `
    <app-kopfleiste titel="Leistungen" [icon]="icon" />

    <div class="seite">
      <header>
        <h1>
          {{ 'Leistungen' | t }} <span class="anzahl">{{ leistungen().length | zahl }}</span>
        </h1>
        @if (darfAendern()) {
          <div class="seitenknoepfe">
            <button type="button" class="knopf" (click)="bearbeiten(null)">
              <svg lucidePlus></svg>
              {{ 'Leistung anlegen' | t }}
            </button>
          </div>
        }
      </header>
      @for (gruppe of gruppen(); track gruppe.name) {
        <section class="karte tabellen-karte">
          <h2>{{ gruppe.name | t }}</h2>
          <ul>
            @for (l of gruppe.leistungen; track l.id) {
              <li [class.ausgeblendet]="!l.aktiv">
                <span
                  class="punkt"
                  [style.background]="themenfarbe(l.topic)"
                  [title]="l.topic | t"
                ></span>
                <div class="name">
                  <strong>{{ l.name | t }}</strong>
                  <span class="nur-vorlesen">, {{ l.topic | t }}</span>
                  @if (!l.aktiv) {
                    <div class="klein">{{ 'Ausgeblendet' | t }}</div>
                  }
                </div>
                <span class="dauer">{{ 'minuten' | satz: { n: l.dauer } }}</span>
                <span class="online" [title]="(l.online ? 'Online buchbar' : 'Nur intern') | t">
                  @if (l.online) {
                    <svg lucideGlobe aria-hidden="true"></svg>
                  } @else {
                    <span aria-hidden="true">–</span>
                  }
                  <span class="nur-vorlesen">
                    {{ (l.online ? 'Online buchbar' : 'Nur intern') | t }}
                  </span>
                </span>
                @if (darfAendern()) {
                  <button
                    type="button"
                    class="knopf still nur-icon"
                    [title]="'Bearbeiten' | t"
                    [attr.aria-label]="('Bearbeiten' | t) + ': ' + (l.name | t)"
                    (click)="bearbeiten(l)"
                  >
                    <svg lucidePencil></svg>
                  </button>
                }
              </li>
            }
          </ul>
        </section>
      }
    </div>
  `,
  styles: `
    .anzahl {
      color: var(--text-3);
    }
    header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 16px;
    }
    /* Auf breiten Bildschirmen bleiben Name und Dauer so nah beieinander. */
    header,
    .karte {
      max-width: 960px;
    }
    h2 {
      padding: 12px 20px;
      background: var(--accent-soft);
    }
    /* Feste Breiten rechts vom Namen, damit die Spalten aller Gruppen untereinander stehen. */
    li {
      display: grid;
      grid-template-columns: 12px minmax(0, 1fr) 72px 24px 48px;
      align-items: center;
      column-gap: 12px;
      min-height: 56px;
      padding: 4px 12px 4px 20px;
      border-top: 1px solid var(--line);
    }
    .punkt {
      width: 12px;
      height: 12px;
      border-radius: 50%;
    }
    .name {
      overflow-wrap: anywhere;
    }
    .dauer {
      text-align: right;
      white-space: nowrap;
    }
    .online {
      display: grid;
      place-items: center;
      color: var(--text-3);
    }
    li .knopf {
      color: var(--accent);
    }
    .ausgeblendet strong,
    .ausgeblendet .dauer {
      color: var(--text-3);
    }
    .ausgeblendet .punkt {
      opacity: 0.5;
    }
    /* Am Handy steht die Dauer unter dem Namen, sonst bleibt für lange Namen zu wenig Platz. */
    @media (max-width: 479px) {
      h2 {
        padding: 12px 16px;
      }
      li {
        grid-template-columns: 12px minmax(0, 1fr) 24px 48px;
        column-gap: 8px;
        padding: 8px 4px 8px 16px;
      }
      .dauer {
        grid-area: 2 / 2;
        text-align: left;
        color: var(--text-3);
      }
      .online {
        grid-area: 1 / 3 / span 2;
      }
      li .knopf {
        grid-area: 1 / 4 / span 2;
      }
    }
  `,
})
export class Leistungen {
  private readonly dialog = inject(Dialog);
  private readonly service = inject(LeistungService);
  private readonly sprache = inject(SpracheService);
  private readonly meldung = inject(MeldungService);
  private readonly sitzung = inject(AuthService).sitzung;

  protected readonly darfAendern = computed(
    () => this.sitzung()?.rechte.includes('leistungen') ?? false,
  );

  protected readonly icon = LucideClipboardList;
  protected readonly themenfarbe = topicColor;

  protected readonly leistungen = signal<Leistung[]>([]);
  /** Nur Gruppen mit Leistungen. Ausgeblendete stehen am Ende ihrer Gruppe. */
  protected readonly gruppen = computed(() =>
    LEISTUNGSGRUPPEN.map((name) => ({
      name,
      leistungen: this.leistungen()
        .filter((l) => l.gruppe === name)
        .sort((a, b) => Number(b.aktiv) - Number(a.aktiv)),
    })).filter((gruppe) => gruppe.leistungen.length > 0),
  );

  constructor() {
    this.lade();
  }

  private lade(): void {
    this.service.list().subscribe((alle) => this.leistungen.set(alle));
  }

  protected bearbeiten(leistung: Leistung | null): void {
    const data: LeistungDialogDaten = {
      leistung,
      speichern: (werte) =>
        (leistung ? this.service.update(leistung, werte) : this.service.create(werte)).pipe(
          tap(() => this.meldung.zeige('Leistung gespeichert')),
        ),
    };
    this.dialog
      .open(LeistungDialog, {
        ...DIALOG,
        data,
        ariaLabel: this.sprache.t(leistung ? 'Leistung bearbeiten' : 'Leistung anlegen'),
      })
      // Auch nach „Abbrechen“ neu laden: Wurde etwas abgelehnt, steht danach der neue Stand da.
      .closed.subscribe(() => this.lade());
  }
}
