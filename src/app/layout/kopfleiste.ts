import { Component, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  LucideChevronRight,
  LucideDynamicIcon,
  LucideIcon,
  LucideMenu,
  LucideSearch,
} from '@lucide/angular';
import { TPipe } from '../i18n/pipes';
import { MenueZustand } from './menue-zustand';
import { SucheService } from './suche.service';

/** Obere Leiste: links Breadcrumb, rechts die Aktionen der Seite (als Inhalt übergeben). */
@Component({
  selector: 'app-kopfleiste',
  imports: [RouterLink, TPipe, LucideMenu, LucideSearch, LucideChevronRight, LucideDynamicIcon],
  template: `
    <button
      #knopf
      type="button"
      class="knopf nur-icon menue-knopf"
      [attr.aria-label]="'Menü' | t"
      [attr.aria-expanded]="menue.offen()"
      (click)="menue.oeffne(knopf)"
    >
      <svg lucideMenu></svg>
    </button>
    <nav [attr.aria-label]="'Du bist hier' | t">
      <svg [lucideIcon]="icon()"></svg>
      @if (oberseite(); as o) {
        <a [routerLink]="o.link">{{ o.text | t }}</a>
        <svg lucideChevronRight></svg>
      }
      <span aria-current="page">{{ titel() | t }}</span>
    </nav>
    <button
      type="button"
      class="knopf nur-icon such-knopf"
      [attr.aria-label]="'Mitglied suchen' | t"
      (click)="suche.oeffne()"
    >
      <svg lucideSearch></svg>
    </button>
    <div class="aktionen"><ng-content /></div>
  `,
  styles: `
    :host {
      position: sticky;
      top: 0;
      z-index: 10;
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 12px 16px;
      min-height: 72px;
      padding: 12px 24px;
      border-bottom: 1px solid var(--line);
      background: var(--card);
    }
    /* Reicht der Platz nicht für beides, rutschen die Aktionen in eine zweite Zeile. */
    nav {
      display: flex;
      flex: 1 1 auto;
      align-items: center;
      gap: 8px;
      min-width: 0;
      color: var(--text-2);
    }
    nav a {
      color: inherit;
      text-decoration: none;
    }
    nav a:hover {
      text-decoration: underline;
    }
    nav span {
      min-width: 0;
      font-weight: 600;
      color: var(--text);
    }
    .aktionen {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }
    .aktionen:empty,
    .menue-knopf,
    .such-knopf {
      display: none;
    }
    @media (max-width: 1023px) {
      .menue-knopf {
        display: inline-flex;
      }
    }
    @media (max-width: 767px) {
      :host {
        position: static;
        padding-inline: 16px;
      }
      nav {
        flex-basis: 0;
      }
      /* Für Seiten, deren Aktion am Handy schon in der Tab-Leiste steht („Neu“) */
      :host(.aktionen-ab-tablet) .aktionen {
        display: none;
      }
      /* Das Menü steht am Handy in der Tab-Leiste, hier bleibt die Suche. */
      .menue-knopf {
        display: none;
      }
      .such-knopf {
        display: inline-flex;
      }
      .aktionen {
        flex: 1 1 100%;
      }
    }
  `,
})
export class Kopfleiste {
  protected readonly menue = inject(MenueZustand);
  protected readonly suche = inject(SucheService);
  readonly icon = input.required<LucideIcon>();
  readonly titel = input.required<string>();
  readonly oberseite = input<{ text: string; link: string }>();
}
