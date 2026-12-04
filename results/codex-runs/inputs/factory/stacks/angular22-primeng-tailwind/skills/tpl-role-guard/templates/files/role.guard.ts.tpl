import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AppRoute } from '@core/routing/app-route.enum';
import { SessionService } from './session-service/session-service';
import { UserRole } from './user-role.enum';

/** Allows signed-in users that have one of `roles`; one factory for every role (FE-AUTH-02). */
export function roleGuard(...roles: UserRole[]): CanActivateFn {
  return () => {
    const session = inject(SessionService);
    const router = inject(Router);
    if (!session.isSignedIn()) return router.createUrlTree(['/', AppRoute.Login]);
    return session.hasAnyRole(roles) ? true : router.createUrlTree(['/']);
  };
}

/** Allows any signed-in user. */
export const authGuard: CanActivateFn = () =>
  inject(SessionService).isSignedIn() || inject(Router).createUrlTree(['/', AppRoute.Login]);

/** Allows only signed-out users (login, registration). */
export const guestGuard: CanActivateFn = () =>
  !inject(SessionService).isSignedIn() || inject(Router).createUrlTree(['/']);
