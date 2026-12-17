import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth.service';
import { FinanceStore } from './finance-store.service';

/** Workspace pages are only reachable when signed in, and wait for the first load of the user's data. */
export const authGuard: CanActivateFn = () => {
  if (!inject(AuthService).currentUser()) return inject(Router).createUrlTree(['/login']);
  // Resolves to true even when loading fails; the shell then shows the error and a retry.
  return inject(FinanceStore).ensureLoaded();
};

/**
 * Signed-in users have no business on the auth pages. Arriving signed out (log-out, or a rejected
 * token) also drops the loaded workspace, so the next sign-in loads that account's own records.
 */
export const guestGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  if (auth.currentUser()) return inject(Router).createUrlTree(['/dashboard']);
  inject(FinanceStore).reset();
  return true;
};
