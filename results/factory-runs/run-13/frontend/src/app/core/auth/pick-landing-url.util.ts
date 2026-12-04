import { ROLE_AREAS } from '@core/auth/auth.constants';
import { UserRole } from '@core/auth/user-role.enum';
import { AppRoute } from '@core/routing/app-route.enum';
import { buildRouteUrl } from '@core/routing/build-route-url.util';

/** A path of this app: one slash then a name — never `//host`, `/\host` or a full address. */
const APP_PATH = /^\/(?![/\\])/;

/**
 * Where a person goes once signed in (AC-1): the page they wanted (`returnUrl`) when it is a path of
 * this app and not the sign-in page itself — the route's own guard sends a role that may not open it
 * to that role's area —, else the area of their role (`/profile`, `/reception`, `/admin/hotels`).
 */
export function pickLandingUrl(returnUrl: string | undefined, role: UserRole): string {
  const loginUrl = buildRouteUrl(AppRoute.Login);
  const wanted =
    returnUrl !== undefined && APP_PATH.test(returnUrl) && returnUrl.split(/[?#]/)[0] !== loginUrl;
  return wanted ? returnUrl : buildRouteUrl(ROLE_AREAS[role]);
}
