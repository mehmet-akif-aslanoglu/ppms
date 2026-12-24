import { computed, inject, Signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import {
  LucideCalendarDays,
  LucideCalendarClock,
  LucideClipboardList,
  LucideFileText,
  LucideLayoutDashboard,
  LucideMessageSquare,
  LucideUsers,
} from '@lucide/angular';
import { filter, map, startWith } from 'rxjs';

/**
 * Die Menüpunkte für Seitenmenü und Tab-Leiste. In der Tab-Leiste ist nur Platz für wenige,
 * die übrigen stehen am Handy unter „Menü“. „Neues Mitglied“ steht auf jeder Seite oben.
 */
export const MENUE = [
  { text: 'Übersicht', inTabLeiste: true, link: '/', icon: LucideLayoutDashboard },
  { text: 'Kalender', inTabLeiste: true, link: '/kalender', icon: LucideCalendarDays },
  { text: 'Mitglieder', inTabLeiste: true, link: '/mitglieder', icon: LucideUsers },
  { text: 'Nachrichten', inTabLeiste: true, link: '/nachrichten', icon: LucideMessageSquare },
  { text: 'Dienstplan', inTabLeiste: false, link: '/dienstplan', icon: LucideCalendarClock },
  { text: 'Leistungen', inTabLeiste: false, link: '/leistungen', icon: LucideClipboardList },
  { text: 'Berichte', inTabLeiste: false, link: '/berichte', icon: LucideFileText },
];

/** Link des aktiven Menüpunkts. Die Akte und „Neues Mitglied“ gehören zu „Mitglieder“. */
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
  return computed(() => (pfad().startsWith('/mitglieder/') ? '/mitglieder' : pfad()));
}
