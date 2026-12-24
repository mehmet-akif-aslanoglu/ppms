import { computed, inject, Signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import {
  LucideCalendarDays,
  LucideCalendarClock,
  LucideClipboardList,
  LucideFileText,
  LucideLayoutDashboard,
  LucideUserPlus,
  LucideUsers,
} from '@lucide/angular';
import { filter, map, startWith } from 'rxjs';

/**
 * Die Menüpunkte für Seitenmenü und Tab-Leiste. In der Tab-Leiste ist nur Platz für vier,
 * dort steht der kurze Text. Punkte ohne kurzen Text stehen am Handy unter „Menü“.
 */
export const MENUE = [
  { text: 'Übersicht', kurz: 'Übersicht', link: '/', icon: LucideLayoutDashboard },
  { text: 'Kalender', kurz: 'Kalender', link: '/kalender', icon: LucideCalendarDays },
  { text: 'Mitglieder', kurz: 'Mitglieder', link: '/mitglieder', icon: LucideUsers },
  { text: 'Neues Mitglied', kurz: 'Neu', link: '/mitglieder/neu', icon: LucideUserPlus },
  { text: 'Dienstplan', kurz: null, link: '/dienstplan', icon: LucideCalendarClock },
  { text: 'Leistungen', kurz: null, link: '/leistungen', icon: LucideClipboardList },
  { text: 'Berichte', kurz: null, link: '/berichte', icon: LucideFileText },
];

/** Link des aktiven Menüpunkts. Die Detailseite eines Mitglieds gehört zu „Mitglieder“. */
export function aktiverMenuepunkt(): Signal<string> {
  const router = inject(Router);
  const pfad = toSignal(
    router.events.pipe(
      filter((e) => e instanceof NavigationEnd),
      startWith(null),
      map(() => router.url.split(/[?#]/)[0]),
    ),
    { requireSync: true },
  );
  return computed(() => (/^\/mitglieder\/(?!neu$)/.test(pfad()) ? '/mitglieder' : pfad()));
}
