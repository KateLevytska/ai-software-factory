import { inject } from '@angular/core';
import { CanActivateFn, Router, UrlTree } from '@angular/router';
import { AppRoute } from '@core/routing/app-route.enum';
import { buildRouteUrl } from '@core/routing/build-route-url.util';
import { ROLE_AREAS } from './auth.constants';
import { buildLoginQuery } from './build-login-query.util';
import { SessionService } from './session-service/session-service';
import { UserRole } from './user-role.enum';

/** The sign-in page, carrying the page the visitor wanted (AC-1). */
function createLoginTree(router: Router, returnUrl: string): UrlTree {
  return router.createUrlTree(['/', AppRoute.Login], { queryParams: buildLoginQuery(returnUrl) });
}

/** The signed-in user's own area: `/profile`, `/reception` or `/admin/hotels` by role. */
function createAreaTree(router: Router, session: SessionService): UrlTree {
  const role = session.user()?.role ?? UserRole.Customer;
  return router.parseUrl(buildRouteUrl(ROLE_AREAS[role]));
}

/** Allows signed-in users that have one of `roles`; another role goes to its own area (FE-AUTH-02). */
export function roleGuard(...roles: UserRole[]): CanActivateFn {
  return (_route, state) => {
    const session = inject(SessionService);
    const router = inject(Router);
    if (!session.isSignedIn()) return createLoginTree(router, state.url);
    return session.hasAnyRole(roles) ? true : createAreaTree(router, session);
  };
}

/** Allows any signed-in user. */
export const authGuard: CanActivateFn = (_route, state) => {
  const session = inject(SessionService);
  return session.isSignedIn() || createLoginTree(inject(Router), state.url);
};

/** Allows only signed-out users (login, registration); a signed-in user goes to their own area. */
export const guestGuard: CanActivateFn = () => {
  const session = inject(SessionService);
  return !session.isSignedIn() || createAreaTree(inject(Router), session);
};
