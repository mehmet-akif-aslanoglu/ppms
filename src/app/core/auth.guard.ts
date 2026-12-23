import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './services';

/** Ohne Sitzung führt jede Seite zum Login. */
export const authGuard: CanActivateFn = () =>
  inject(AuthService).sitzung() !== null || inject(Router).createUrlTree(['/login']);
