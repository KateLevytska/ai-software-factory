import { AppRoute } from './app-route.enum';
import { buildRouteUrl } from './build-route-url.util';

/**
 * The router command of a route that has parameters (`admin/rooms/:roomId`): each `:name` is filled
 * with its value, encoded. One string is one command that the router splits itself (fe-routing).
 */
export function buildRouteLink(
  route: AppRoute,
  params: Readonly<Record<string, string>>
): readonly string[] {
  const url = Object.entries(params).reduce(
    (path, [name, value]) => path.replace(`:${name}`, encodeURIComponent(value)),
    buildRouteUrl(route)
  );
  return [url];
}
