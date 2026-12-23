import { Routes } from '@angular/router';
import { authGuard } from './core/auth.guard';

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
        path: 'berichte',
        title: 'Berichte',
        loadComponent: () => import('./pages/berichte/berichte').then((m) => m.Berichte),
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
