import { ComponentType } from '@angular/cdk/portal';
import { computed, inject, Signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import {
  LucideCalendarDays,
  LucideCalendarClock,
  LucideClipboardList,
  LucideFileText,
  LucideFolder,
  LucideIcon,
  LucideLayoutDashboard,
  LucideListTodo,
  LucideMessageSquare,
  LucideUsers,
} from '@lucide/angular';
import { filter, map, startWith } from 'rxjs';
import { ZUSATZ_MENUE } from '../zusatz';

export interface Menuepunkt {
  text: string;
  inTabLeiste: boolean;
  link: string;
  icon: LucideIcon;
  /** Nur mit diesem Recht zu sehen. */
  recht?: string;
}

/** Womit man das eigene Passwort ändert. Gibt es nur mit Backend. */
export interface PasswortAendern {
  icon: LucideIcon;
  /** Der Dialog wird erst beim Klick geladen. */
  dialog: () => Promise<ComponentType<unknown>>;
}

/**
 * Die Menüpunkte für Seitenmenü und Tab-Leiste. In der Tab-Leiste ist nur Platz für wenige,
 * die übrigen stehen am Handy unter „Menü“. „Neues Mitglied“ steht auf jeder Seite oben.
 */
export const MENUE: Menuepunkt[] = [
  { text: 'Übersicht', inTabLeiste: true, link: '/', icon: LucideLayoutDashboard },
  { text: 'Kalender', inTabLeiste: true, link: '/kalender', icon: LucideCalendarDays },
  {
    text: 'Aufgaben',
    inTabLeiste: false,
    link: '/aufgaben',
    icon: LucideListTodo,
    recht: 'aufgaben',
  },
  { text: 'Mitglieder', inTabLeiste: true, link: '/mitglieder', icon: LucideUsers },
  { text: 'Dateien', inTabLeiste: false, link: '/dateien', icon: LucideFolder, recht: 'dateien' },
  { text: 'Nachrichten', inTabLeiste: true, link: '/nachrichten', icon: LucideMessageSquare },
  { text: 'Dienstplan', inTabLeiste: false, link: '/dienstplan', icon: LucideCalendarClock },
  { text: 'Leistungen', inTabLeiste: false, link: '/leistungen', icon: LucideClipboardList },
  { text: 'Berichte', inTabLeiste: false, link: '/berichte', icon: LucideFileText },
  ...ZUSATZ_MENUE,
];

/** Link des aktiven Menüpunkts. Die Akte und „Neues Mitglied“ gehören zu „Mitglieder“, Ordner zu „Dateien“. */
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
  return computed(() => pfad().replace(/^\/(mitglieder|dateien)\/.*/, '/$1'));
}
