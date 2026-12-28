import { Location } from '@angular/common';
import { Component, DestroyRef, inject, input, output } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Navigation, Router, RouterLink, RouterLinkActive } from '@angular/router';
import {
  LucideCalendarPlus,
  LucideChevronLeft,
  LucideChevronRight,
  LucideDynamicIcon,
  LucideIcon,
  LucideMenu,
  LucideSearch,
  LucideUserPlus,
} from '@lucide/angular';
import { NeuerTermin } from '../core/models';
import { TPipe } from '../i18n/pipes';
import { TerminOeffner } from '../pages/kalender/termin-oeffner';
import { MenueZustand } from './menue-zustand';
import { SucheService } from './suche.service';

/**
 * Obere Leiste: links, wo man ist, rechts auf jeder Seite „Neues Mitglied“ und „Neuer Termin“.
 * Knöpfe, die nur zu einer Seite gehören, stehen dort neben der Überschrift (`.seitenknoepfe`).
 */
@Component({
  selector: 'app-kopfleiste',
  imports: [
    RouterLink,
    RouterLinkActive,
    TPipe,
    LucideCalendarPlus,
    LucideChevronLeft,
    LucideChevronRight,
    LucideDynamicIcon,
    LucideMenu,
    LucideSearch,
    LucideUserPlus,
  ],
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
    <nav [class.mit-oberseite]="oberseite()" [attr.aria-label]="'Du bist hier' | t">
      <svg class="seitensymbol" [lucideIcon]="icon()"></svg>
      @if (oberseite(); as o) {
        <a [href]="adresse(o.link)" (click)="zurueck($event, o.link)">
          <svg class="zurueck" lucideChevronLeft></svg>
          {{ o.text | t }}
        </a>
        <svg class="trenner" lucideChevronRight></svg>
      }
      <span aria-current="page">{{ titel() | t }}</span>
    </nav>
    <div class="aktionen">
      <a
        class="knopf"
        routerLink="/mitglieder/neu"
        routerLinkActive="hier"
        ariaCurrentWhenActive="page"
        [attr.aria-label]="'Neues Mitglied' | t"
        [title]="'Neues Mitglied' | t"
      >
        <svg lucideUserPlus></svg>
        <span>{{ 'Neues Mitglied' | t }}</span>
      </a>
      <button
        type="button"
        class="knopf primaer"
        [attr.aria-label]="'Neuer Termin' | t"
        [title]="'Neuer Termin' | t"
        (click)="neuerTermin()"
      >
        <svg lucideCalendarPlus></svg>
        <span>{{ 'Neuer Termin' | t }}</span>
      </button>
      <button
        type="button"
        class="knopf nur-icon such-knopf"
        [attr.aria-label]="'Mitglied suchen' | t"
        (click)="suche.oeffne()"
      >
        <svg lucideSearch></svg>
      </button>
    </div>
  `,
  styles: `
    :host {
      position: sticky;
      top: 0;
      z-index: 10;
      display: flex;
      align-items: center;
      gap: 16px;
      min-height: 72px;
      padding: 12px 24px;
      border-bottom: 1px solid var(--line);
      background: var(--card);
    }
    nav {
      display: flex;
      flex: 1;
      align-items: center;
      gap: 8px;
      min-width: 0;
      color: var(--text-2);
    }
    nav a {
      color: inherit;
      text-decoration: none;
    }
    @media (hover: hover) {
      nav a:hover {
        text-decoration: underline;
      }
    }
    nav span {
      min-width: 0;
      font-weight: 600;
      color: var(--text);
    }
    /* Ein langer Name liefe sonst unter die Knöpfe. Ganz steht er darunter als Überschrift. */
    .mit-oberseite > * {
      flex: none;
    }
    .mit-oberseite span {
      flex: 0 1 auto;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .aktionen {
      display: flex;
      flex: none;
      gap: 8px;
    }
    .hier {
      border: 2px solid var(--accent);
      background: var(--accent-soft);
    }
    .zurueck,
    .menue-knopf,
    .such-knopf {
      display: none;
    }
    @media (max-width: 1023px) {
      .menue-knopf,
      .such-knopf {
        display: inline-flex;
      }
    }
    /* Am Handy nur Symbole, das Menü steht dort in der Tab-Leiste. */
    @media (max-width: 767px) {
      :host {
        position: static;
        gap: 8px;
        padding-inline: 16px;
      }
      .menue-knopf,
      .aktionen span {
        display: none;
      }
      .aktionen .knopf {
        width: 48px;
        padding: 0;
      }
      /* Statt des ganzen Pfads nur der Weg zurück, der Titel steht gleich darunter. */
      .mit-oberseite > :not(a) {
        display: none;
      }
      .mit-oberseite a {
        display: flex;
        align-items: center;
        gap: 4px;
        min-height: 48px;
        font-weight: 600;
      }
      .zurueck {
        display: block;
      }
    }
  `,
})
export class Kopfleiste {
  private readonly termine = inject(TerminOeffner);
  private readonly destroyRef = inject(DestroyRef);
  private readonly router = inject(Router);
  private readonly location = inject(Location);
  protected readonly menue = inject(MenueZustand);
  protected readonly suche = inject(SucheService);
  readonly icon = input.required<LucideIcon>();
  readonly titel = input.required<string>();
  readonly oberseite = input<{ text: string; link: string }>();
  /** Womit der Termin-Dialog ausgefüllt ist, z. B. mit dem Mitglied, dessen Akte offen ist. */
  readonly terminVorgabe = input<Partial<NeuerTermin>>({});
  /** Ein neuer Termin ist gespeichert. Seiten, die Termine zeigen, laden dann neu. */
  readonly terminAngelegt = output();

  protected adresse(link: string): string {
    return this.location.prepareExternalUrl(link);
  }

  /**
   * Kam man von dort, geht es im Verlauf zurück: Der Browser stellt Suche und Stelle wieder her.
   * Mit Strg, Umschalt oder der mittleren Taste bleibt es ein normaler Link.
   */
  protected zurueck(e: MouseEvent, link: string): void {
    if (e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    if (this.kamVon(link)) this.location.back();
    else this.router.navigateByUrl(link, { info: 'zurueck' });
  }

  private kamVon(link: string): boolean {
    const letzte = this.router.lastSuccessfulNavigation();
    const pfad = (navigation: Navigation | null | undefined) =>
      navigation?.finalUrl && this.router.serializeUrl(navigation.finalUrl).split(/[?#]/)[0];
    // Im Chat liegen Liste und Unterhaltung auf demselben Pfad, davor kann eine andere offen sein.
    return (
      letzte?.trigger === 'imperative' &&
      !letzte.extras.replaceUrl &&
      pfad(letzte) !== link &&
      pfad(letzte.previousNavigation) === link
    );
  }

  protected neuerTermin(): void {
    this.termine
      .oeffne((aktionen) => aktionen.anlegen(this.terminVorgabe()))
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.terminAngelegt.emit());
  }
}
