import { AppRoute } from '@core/routing/app-route.enum';
import { buildRouteUrl } from '@core/routing/build-route-url.util';

/**
 * The routes the shell links to (FE-ROUTE-02). A route of two segments (`admin/staff`) is one
 * command that the router splits itself: `['/', 'admin/staff']` would encode the slash (`admin%2Fstaff`).
 */
export const LAYOUT_LINKS = {
  /** Home is `['/']`: the empty AppRoute.Home as a command adds a segment no route matches (run-6). */
  home: ['/'],
  hotels: ['/', AppRoute.Hotels],
  bookings: ['/', AppRoute.Reception],
  adminHotels: [buildRouteUrl(AppRoute.AdminHotels)],
  adminStaff: [buildRouteUrl(AppRoute.AdminStaff)],
  adminReports: [buildRouteUrl(AppRoute.AdminReports)],
  signIn: ['/', AppRoute.Login],
  profile: ['/', AppRoute.Profile],
} as const;
