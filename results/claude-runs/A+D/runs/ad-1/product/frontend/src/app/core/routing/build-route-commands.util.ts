import { AppRoute } from './app-route.enum';
import { buildRouteUrl } from './build-route-url.util';

/**
 * The command array of a route and its parameters (FE-ROUTE-02). The route's path goes first as one
 * absolute string, so a path of several segments (`admin/hotels`) is split by the router instead of
 * being encoded into one segment (`/admin%2Fhotels`).
 */
export function buildRouteCommands(route: AppRoute, ...params: string[]): string[] {
  return [buildRouteUrl(route), ...params];
}
