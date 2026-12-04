import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AppRoute } from '@core/routing/app-route.enum';
import { SessionService } from './session-service/session-service';
import { UserRole } from './user-role.enum';
import { buildRouteCommands } from '@core/routing/build-route-commands.util';

/** The sign-in page with the way back to the page the visitor wanted (DEF-SEC-04). */
const buildSignIn = (router: Router, returnUrl: string) =>
  router.createUrlTree(buildRouteCommands(AppRoute.Login), { queryParams: { returnUrl } });

/** Allows signed-in users that have one of `roles`; one factory for every role (FE-AUTH-02). */
export function roleGuard(...roles: UserRole[]): CanActivateFn {
  return (_route, state) => {
    const session = inject(SessionService);
    const router = inject(Router);
    if (!session.isSignedIn()) return buildSignIn(router, state.url);
    return session.hasAnyRole(roles) ? true : router.createUrlTree(['/']);
  };
}

/** Allows any signed-in user; a visitor signs in first and comes back. */
export const authGuard: CanActivateFn = (_route, state) =>
  inject(SessionService).isSignedIn() || buildSignIn(inject(Router), state.url);

/** Allows only signed-out users (sign-in, registration): a signed-in user goes home. */
export const guestGuard: CanActivateFn = () =>
  !inject(SessionService).isSignedIn() || inject(Router).createUrlTree(['/']);
