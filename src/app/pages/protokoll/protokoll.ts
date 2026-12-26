import { Component, ElementRef, computed, inject, viewChild } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormControl } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { LucideHistory } from '@lucide/angular';
import { BehaviorSubject, switchMap } from 'rxjs';
import { PRO_SEITE, ProtokollService } from '../../core/services';
import { SatzPipe, TPipe } from '../../i18n/pipes';
import { Kopfleiste } from '../../layout/kopfleiste';
import { Blaettern } from '../../shared/blaettern';
import { Textfeld } from '../../shared/textfeld';

/** Die übrigen Aktionen sagen schon selbst, worum es geht, z. B. „Zahlung eingetragen“. */
const TEXTE: Record<string, string> = {
  angelegt: 'Mitglied angelegt',
  geöffnet: 'Akte geöffnet',
  gelöscht: 'Mitglied gelöscht',
};

/** Wer wann welche Akte geöffnet, geändert oder gelöscht hat. Von hier geht es direkt zur Akte. */
@Component({
  selector: 'app-protokoll',
  imports: [RouterLink, Kopfleiste, Blaettern, Textfeld, TPipe, SatzPipe],
  template: `
    <app-kopfleiste titel="Protokoll" [icon]="icon" />

    <div class="seite">
      <h1>{{ 'Protokoll' | t }}</h1>

      <form class="karte" role="search" (submit)="$event.preventDefault()">
        <app-textfeld label="Mitgliedsnr." platzhalter="JJJJ 000000" [control]="nr" />
      </form>

      @if (liste(); as l) {
        <section #anfang class="karte tabellen-karte">
          @if (l.eintraege.length) {
            <table class="tabelle als-karten">
              <thead>
                <tr>
                  <th scope="col">{{ 'Zeitpunkt' | t }}</th>
                  <th scope="col">{{ 'Mitarbeiter:in' | t }}</th>
                  <th scope="col">{{ 'Aktion' | t }}</th>
                  <th scope="col">{{ 'Mitglied' | t }}</th>
                </tr>
              </thead>
              <tbody>
                @for (e of l.eintraege; track e.id) {
                  <tr>
                    <td class="nowrap" [attr.data-titel]="'Zeitpunkt' | t">
                      {{ e.datum }} {{ e.zeit }}
                    </td>
                    <td [attr.data-titel]="'Mitarbeiter:in' | t">{{ e.person }}</td>
                    <td [attr.data-titel]="'Aktion' | t">
                      <span class="stapel">
                        {{ text(e.aktion) | t }}
                        @if (e.von) {
                          <span class="klein">{{
                            'zeitraumVonBis' | satz: { von: e.von, bis: e.bis }
                          }}</span>
                        }
                      </span>
                    </td>
                    <!-- Exporte gehören zu keinem Mitglied. -->
                    <td [class.kartentitel]="e.num !== null" [class.ohne]="e.num === null">
                      @if (e.num !== null) {
                        <span class="stapel">
                          @if (e.mitglied) {
                            <a [routerLink]="['/mitglieder', e.year + '-' + e.num]">{{
                              e.mitglied
                            }}</a>
                          } @else {
                            {{ 'Gelöschtes Mitglied' | t }}
                          }
                          <span class="klein">{{ e.year }} {{ e.num }}</span>
                        </span>
                      }
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          } @else {
            <p class="leer">{{ 'Keine Einträge' | t }}</p>
          }
        </section>

        <app-blaettern [seite]="l.seite" [seiten]="seiten()" (wechsel)="blaettere($event)" />
      }
    </div>
  `,
  styles: `
    form app-textfeld {
      max-width: 320px;
    }
    .stapel {
      display: grid;
      min-width: 0;
      overflow-wrap: anywhere;
    }
    a {
      font-weight: 600;
      color: var(--text);
    }
    .leer {
      padding: 48px 24px;
      text-align: center;
      color: var(--text-2);
    }
    @media (max-width: 767px) {
      .kartentitel {
        order: -1;
      }
      /* Die leere Zelle wäre sonst der Titel der Karte. */
      .als-karten .ohne {
        display: none;
      }
    }
  `,
})
export class Protokoll {
  private readonly service = inject(ProtokollService);

  protected readonly icon = LucideHistory;
  protected readonly text = (aktion: string): string => TEXTE[aktion] ?? aktion;
  protected readonly nr = new FormControl('', { nonNullable: true });

  private readonly wahl = new BehaviorSubject({ nr: '', seite: 1 });
  protected readonly liste = toSignal(
    this.wahl.pipe(switchMap(({ nr, seite }) => this.service.list(nr, seite))),
  );
  protected readonly seiten = computed(() => Math.ceil((this.liste()?.anzahl ?? 0) / PRO_SEITE));
  private readonly anfang = viewChild<ElementRef<HTMLElement>>('anfang');

  constructor() {
    this.nr.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe((nr) => this.wahl.next({ nr, seite: 1 }));
  }

  protected blaettere(seite: number): void {
    this.wahl.next({ nr: this.nr.value, seite });
    this.anfang()?.nativeElement.scrollIntoView?.();
  }
}
