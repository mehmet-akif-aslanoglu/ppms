import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { Anmeldeziel } from './anmeldeziel';
import { AuthService } from './services';

/** Ob die Anwendung über „Zurück“ oder „Vor“ im Browser neu gestartet wurde. */
const ausDemVerlauf = (): boolean => {
  const [start] = performance.getEntriesByType('navigation') as PerformanceNavigationTiming[];
  return start?.type === 'back_forward';
};

/** Ohne Sitzung führt jede Seite zum Login. */
export const authGuard: CanActivateFn = (_, state) => {
  if (inject(AuthService).sitzung() !== null) return true;
  const router = inject(Router);
  // Nur beim Öffnen der Anwendung, z. B. über ein Lesezeichen. Nach dem Abmelden würde sonst die
  // nächste Person in einer fremden Akte landen, auch über „Zurück“ im Browser.
  if (!router.navigated && !ausDemVerlauf()) inject(Anmeldeziel).merke(state.url);
  return router.createUrlTree(['/login']);
};
