import { Params } from '@angular/router';
import { AppRoute } from '@core/routing/app-route.enum';
import { buildRouteUrl } from '@core/routing/build-route-url.util';
import { AuthQueryParam } from './auth-query-param.enum';

/** The query of the sign-in page that carries the page the visitor wanted; none for the sign-in page itself and the home page. */
export function buildLoginQuery(returnUrl: string): Params {
  const isLoginPage = returnUrl.split('?')[0] === buildRouteUrl(AppRoute.Login);
  const isHome = returnUrl === buildRouteUrl(AppRoute.Home);
  return isLoginPage || isHome ? {} : { [AuthQueryParam.ReturnUrl]: returnUrl };
}
