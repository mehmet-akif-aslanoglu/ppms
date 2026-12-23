import { Component, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CdkTrapFocus } from '@angular/cdk/a11y';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { filter, fromEvent, merge } from 'rxjs';
import { MenueZustand } from './menue-zustand';
import { Seitenmenue } from './seitenmenue';
import { SucheService } from './suche.service';
import { TabLeiste } from './tab-leiste';

/** Rahmen für alle Seiten außer dem Login: Seitenmenü links, Seite rechts, am Handy Tab-Leiste unten. */
@Component({
  selector: 'app-rahmen',
  imports: [RouterOutlet, Seitenmenue, TabLeiste, CdkTrapFocus],
  host: { '(document:keydown)': 'taste($event)' },
  template: `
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
    <main [inert]="menue.offen()">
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
      background: var(--accent-soft);
    }
    main {
      min-height: 100dvh;
      margin-left: 256px;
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

  constructor() {
    // Das aufgeklappte Menü schließt nach einem Seitenwechsel und sobald wieder genug Platz ist.
    const seitenwechsel = inject(Router).events.pipe(filter((e) => e instanceof NavigationEnd));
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
