import { Component, DestroyRef, ElementRef, Injector, inject, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CdkTrapFocus } from '@angular/cdk/a11y';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { filter, fromEvent, merge } from 'rxjs';
import { TPipe } from '../i18n/pipes';
import { fokusAuf } from '../shared/fokus';
import { MeldungService } from '../shared/meldung';
import { MenueZustand } from './menue-zustand';
import { Seitenmenue } from './seitenmenue';
import { SucheService } from './suche.service';
import { TabLeiste } from './tab-leiste';

/** Rahmen für alle Seiten außer dem Login: Seitenmenü links, Seite rechts, am Handy Tab-Leiste unten. */
@Component({
  selector: 'app-rahmen',
  imports: [RouterOutlet, Seitenmenue, TabLeiste, CdkTrapFocus, TPipe],
  host: { '(document:keydown)': 'taste($event)' },
  template: `
    <button type="button" class="knopf zum-inhalt" (click)="inhalt.focus()">
      {{ 'Zum Inhalt' | t }}
    </button>
    @if (menue.offen()) {
      <div class="abdunkeln" (click)="menue.schliesse()"></div>
    }
    <aside
      [class.offen]="menue.offen()"
      [cdkTrapFocus]="menue.offen()"
      [cdkTrapFocusAutoCapture]="menue.offen()"
      (keydown.escape)="menue.schliesse()"
    >
      <app-seitenmenue (suchen)="suche.oeffne()" />
    </aside>
    <main #inhalt tabindex="-1" [inert]="menue.offen()">
      <router-outlet />
    </main>
    <app-tab-leiste [inert]="menue.offen()" />
  `,
  styles: `
    aside {
      position: fixed;
      inset: 0 auto 0 0;
      z-index: 30;
      width: 256px;
      overflow-y: auto;
      border-right: 1px solid var(--line);
      background: var(--menue-grund);
    }
    main {
      min-height: 100dvh;
      margin-left: 256px;
      outline: none;
    }
    /* Nur mit der Tastatur zu sehen, für alle, die nicht jedes Mal durch das ganze Menü wollen. */
    .zum-inhalt {
      position: fixed;
      top: 8px;
      left: 8px;
      z-index: 40;
    }
    .zum-inhalt:not(:focus) {
      transform: translateY(-100px);
    }
    .abdunkeln {
      position: fixed;
      inset: 0;
      z-index: 20;
      background: rgba(23, 52, 58, 0.45);
    }
    @media (max-width: 1023px) {
      aside {
        visibility: hidden;
        transform: translateX(-100%);
      }
      aside.offen {
        visibility: visible;
        transform: none;
        box-shadow: var(--schatten-hoch);
      }
      main {
        margin-left: 0;
      }
    }
    @media (max-width: 767px) {
      aside {
        inset: auto 0 0;
        width: auto;
        max-height: 100dvh;
        border-right: 0;
        border-radius: var(--radius-karte) var(--radius-karte) 0 0;
        transform: translateY(100%);
      }
      main {
        padding-bottom: var(--tab-leiste);
      }
    }
  `,
})
export class Rahmen {
  protected readonly suche = inject(SucheService);
  protected readonly menue = inject(MenueZustand);

  private readonly inhalt = viewChild.required<ElementRef<HTMLElement>>('inhalt');

  constructor() {
    // Eine Meldung kann einen Namen enthalten und soll nach dem Abmelden nicht stehen bleiben.
    const meldung = inject(MeldungService);
    inject(DestroyRef).onDestroy(() => meldung.schliesse());

    const router = inject(Router);
    const injector = inject(Injector);
    const seitenwechsel = router.events.pipe(filter((e) => e instanceof NavigationEnd));
    // Mit dem angeklickten Link verschwindet oft der Fokus. Beim Öffnen der Anwendung bleibt er oben.
    seitenwechsel
      .pipe(
        filter(() => !!router.lastSuccessfulNavigation()?.previousNavigation),
        takeUntilDestroyed(),
      )
      .subscribe(() => fokusAuf(injector, () => this.inhalt().nativeElement));

    // Das aufgeklappte Menü schließt nach einem Seitenwechsel und sobald wieder genug Platz ist.
    const genugPlatz = fromEvent(window.matchMedia('(min-width: 1024px)'), 'change');
    merge(seitenwechsel, genugPlatz)
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.menue.schliesse());
  }

  protected taste(e: KeyboardEvent): void {
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      this.suche.oeffne();
    }
  }
}
