import { AppRoute } from './app-route.enum';

/**
 * The URL of a route as a string, for the places that need one: comparing the current path, a
 * return URL. Navigation, redirects and links use its command array, `buildRouteCommands` (FE-ROUTE-02).
 */
export function buildRouteUrl(route: AppRoute): string {
  return `/${route}`;
}
