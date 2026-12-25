import { inject } from '@angular/core';
import { CanActivateFn, Router, Routes } from '@angular/router';
import { LucideHistory, LucideKeyRound } from '@lucide/angular';
import { AuthService } from './core/services';
import { TR_BACKEND } from './i18n/tr-backend';
import type { Menuepunkt, PasswortAendern } from './layout/menuepunkte';

/** Ersetzt zusatz.ts im Build „backend“: Zugänge, Protokoll und das eigene Passwort. */

/** Ohne das Recht führt die Adresse zur Startseite. */
const darf =
  (recht: string): CanActivateFn =>
  () =>
    inject(AuthService).sitzung()?.rechte.includes(recht) || inject(Router).createUrlTree(['/']);

export const ZUSATZ_ROUTEN: Routes = [
  {
    path: 'zugaenge',
    title: 'Zugänge',
    canActivate: [darf('zugaenge')],
    loadComponent: () => import('./pages/zugaenge/zugaenge').then((m) => m.Zugaenge),
  },
  {
    path: 'protokoll',
    title: 'Protokoll',
    canActivate: [darf('protokoll')],
    loadComponent: () => import('./pages/protokoll/protokoll').then((m) => m.Protokoll),
  },
];

export const ZUSATZ_MENUE: Menuepunkt[] = [
  {
    text: 'Zugänge',
    inTabLeiste: false,
    link: '/zugaenge',
    icon: LucideKeyRound,
    recht: 'zugaenge',
  },
  {
    text: 'Protokoll',
    inTabLeiste: false,
    link: '/protokoll',
    icon: LucideHistory,
    recht: 'protokoll',
  },
];

export const ZUSATZ_TR: Record<string, string> = TR_BACKEND;

export const PASSWORT_AENDERN: PasswortAendern | null = {
  icon: LucideKeyRound,
  dialog: () => import('./pages/zugaenge/passwort-dialog').then((m) => m.PasswortDialog),
};
