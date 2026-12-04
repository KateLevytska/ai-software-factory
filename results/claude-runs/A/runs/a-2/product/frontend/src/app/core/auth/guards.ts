import { inject } from '@angular/core';
import { Router, type CanActivateFn } from '@angular/router';
import type { Role } from '../api/models';
import { SessionStore } from './session.store';

/** Lets in the signed-in accounts of the roles; others sign in or go to their own area. */
export function roleGuard(...roles: Role[]): CanActivateFn {
  return (_route, state) => {
    const session = inject(SessionStore);
    const router = inject(Router);
    const user = session.user();
    if (!user) return router.createUrlTree(['/login'], { queryParams: { returnUrl: state.url } });
    if (roles.length && !roles.includes(user.role)) return router.createUrlTree([session.homeOf(user)]);
    return true;
  };
}

/** Pages for guests only (sign-in, registration): a signed-in person goes to their area. */
export const guestOnlyGuard: CanActivateFn = () => {
  const session = inject(SessionStore);
  const user = session.user();
  return user ? inject(Router).createUrlTree([session.homeOf(user)]) : true;
};
