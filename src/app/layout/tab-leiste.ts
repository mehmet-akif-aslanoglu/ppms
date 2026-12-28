import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideDynamicIcon, LucideMenu } from '@lucide/angular';
import { TPipe } from '../i18n/pipes';
import { AufgabenStand } from '../shared/aufgaben-stand';
import { NachrichtenStand } from '../shared/nachrichten-stand';
import { Ungelesen } from '../shared/ungelesen';
import { MenueZustand } from './menue-zustand';
import { aktiverMenuepunkt, MENUE } from './menuepunkte';

/** Feste Leiste unten am Handy. „Menü“ öffnet die übrigen Seiten, Sprache und Abmelden. */
@Component({
  selector: 'app-tab-leiste',
  imports: [RouterLink, TPipe, Ungelesen, LucideDynamicIcon, LucideMenu],
  template: `
    <nav [attr.aria-label]="'Menü' | t">
      @for (punkt of punkte; track punkt.link) {
        <a
          [routerLink]="punkt.link"
          [class.aktiv]="aktiv() === punkt.link"
          [attr.aria-current]="aktiv() === punkt.link ? 'page' : null"
        >
          <span class="symbol">
            <svg [lucideIcon]="punkt.icon"></svg>
            @if (punkt.link === '/nachrichten' && stand.ungelesen(); as n) {
              <app-ungelesen class="am-symbol" [anzahl]="n" />
            }
          </span>
          <span>{{ punkt.text | t }}</span>
        </a>
      }
      <button
        #knopf
        type="button"
        [class.aktiv]="imMenue()"
        [attr.aria-expanded]="menue.offen()"
        (click)="menue.oeffne(knopf)"
      >
        <span class="symbol">
          <svg lucideMenu></svg>
          @if (aufgaben.faellig().length) {
            <span class="punkt"></span>
          }
        </span>
        <span>{{ 'Menü' | t }}</span>
        @if (aufgaben.faellig().length; as n) {
          <span class="nur-vorlesen">{{ 'Aufgaben' | t }}: {{ n }} {{ 'für heute' | t }}</span>
        }
      </button>
    </nav>
  `,
  styles: `
    :host {
      display: none;
    }
    @media (max-width: 767px) {
      :host {
        position: fixed;
        inset: auto 0 0;
        z-index: 10;
        display: block;
        height: var(--tab-leiste);
        border-top: 1px solid var(--line);
        background: var(--card);
      }
    }
    @media print {
      :host {
        display: none;
      }
    }
    nav {
      display: flex;
      height: 100%;
    }
    /* Breite nach Textlänge, damit die Schrift möglichst groß bleibt */
    a,
    button {
      display: flex;
      flex: 1 1 auto;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 4px;
      padding: 0 2px;
      border: 0;
      background: transparent;
      font-size: 15px;
      line-height: 20px;
      font-weight: 600;
      text-decoration: none;
      white-space: nowrap;
      color: var(--text-2);
    }
    a:focus-visible,
    button:focus-visible {
      outline-offset: -3px;
      border-radius: var(--radius-innen);
    }
    .symbol {
      position: relative;
      display: grid;
      place-items: center;
      width: 40px;
      height: 28px;
      border-radius: 14px;
    }
    /* Es gibt fällige Aufgaben, die Seite dazu steht im Menü. */
    .punkt {
      position: absolute;
      top: 0;
      left: 28px;
      width: 10px;
      height: 10px;
      border-radius: 5px;
      background: var(--accent);
      box-shadow: 0 0 0 2px var(--card);
    }
    .aktiv {
      color: var(--accent);
    }
    .aktiv .symbol {
      background: var(--accent);
      color: #fff;
    }
    /* Fünf Punkte passen unter 375 px nicht in 15px nebeneinander. */
    @media (max-width: 374px) {
      a,
      button {
        font-size: 13px;
      }
    }
  `,
})
export class TabLeiste {
  protected readonly menue = inject(MenueZustand);
  protected readonly stand = inject(NachrichtenStand);
  protected readonly aufgaben = inject(AufgabenStand);
  protected readonly punkte = MENUE.filter((p) => p.inTabLeiste);
  protected readonly aktiv = aktiverMenuepunkt();
  /** Die offene Seite steht nicht in der Leiste, sondern unter „Menü“. */
  protected readonly imMenue = computed(() =>
    MENUE.some((p) => !p.inTabLeiste && p.link === this.aktiv()),
  );
}
