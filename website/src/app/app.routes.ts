import { Routes } from '@angular/router';
import { Buchen } from './buchen';
import { Link } from './link';

export const routes: Routes = [
  { path: '', component: Buchen },
  // Die zwei Links aus den E-Mails, das Token steht hinter dem #.
  { path: 'bestaetigen', component: Link, data: { bestaetigen: true } },
  { path: 'termin', component: Link, data: { bestaetigen: false } },
  { path: '**', redirectTo: '' },
];
