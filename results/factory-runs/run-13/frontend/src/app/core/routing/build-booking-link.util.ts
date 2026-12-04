import { AppRoute } from './app-route.enum';

/** The router commands of a route that is about one booking (its `:bookingId` segment): the route's own path with the booking's id in its place (FE-ROUTE-02). */
export function buildBookingLink(route: AppRoute, bookingId: string): string[] {
  return ['/', ...route.split('/').map(segment => (segment.startsWith(':') ? bookingId : segment))];
}
