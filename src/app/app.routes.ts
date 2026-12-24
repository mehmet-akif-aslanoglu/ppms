import { Routes } from '@angular/router';
import { authGuard } from './core/auth.guard';
import type { Dienstplan } from './pages/dienstplan/dienstplan';

/** Der Titel ist ein Wörterbuch-Eintrag und wird in i18n/seitentitel.ts übersetzt. */
export const routes: Routes = [
  {
    path: 'login',
    title: 'Anmelden',
    loadComponent: () => import('./pages/login/login').then((m) => m.Login),
  },
  {
    path: '',
    canActivate: [authGuard],
    loadComponent: () => import('./layout/rahmen').then((m) => m.Rahmen),
    children: [
      {
        path: '',
        pathMatch: 'full',
        title: 'Übersicht',
        loadComponent: () => import('./pages/uebersicht/uebersicht').then((m) => m.Uebersicht),
      },
      {
        path: 'kalender',
        title: 'Kalender',
        loadComponent: () => import('./pages/kalender/kalender').then((m) => m.Kalender),
      },
      {
        path: 'dienstplan',
        title: 'Dienstplan',
        canDeactivate: [(seite: Dienstplan) => seite.darfVerlassen()],
        loadComponent: () => import('./pages/dienstplan/dienstplan').then((m) => m.Dienstplan),
      },
      {
        path: 'leistungen',
        title: 'Leistungen',
        loadComponent: () => import('./pages/leistungen/leistungen').then((m) => m.Leistungen),
      },
      {
        path: 'mitglieder',
        title: 'Mitglieder',
        loadComponent: () => import('./pages/mitglieder/mitglieder').then((m) => m.Mitglieder),
      },
      {
        path: 'mitglieder/neu',
        title: 'Neues Mitglied',
        loadComponent: () =>
          import('./pages/neues-mitglied/neues-mitglied').then((m) => m.NeuesMitgliedSeite),
      },
      {
        path: 'mitglieder/:nr',
        title: 'Mitglied',
        loadComponent: () => import('./pages/mitglied/mitglied').then((m) => m.Mitglied),
      },
      {
        path: 'nachrichten',
        title: 'Nachrichten',
        loadComponent: () => import('./pages/nachrichten/nachrichten').then((m) => m.Nachrichten),
      },
      {
        path: 'berichte',
        title: 'Berichte',
        loadComponent: () => import('./pages/berichte/berichte').then((m) => m.Berichte),
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
