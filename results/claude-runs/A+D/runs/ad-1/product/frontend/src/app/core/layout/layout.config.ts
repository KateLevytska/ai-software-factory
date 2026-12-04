import { AppRoute } from '@core/routing/app-route.enum';
import { buildRouteCommands } from '@core/routing/build-route-commands.util';

/** Settings of the shell layout (reference reference-landing). */
export const LAYOUT_CONFIG = {
  /** The header turns translucent once the page is scrolled this far (px). */
  scrolledFromPx: 50,
} as const;

/** The routes the shell links to (FE-ROUTE-02). */
export const LAYOUT_LINKS = {
  /** Home is `['/']`: the empty AppRoute.Home as a command adds a segment no route matches (run-6). */
  home: ['/'],
  signIn: buildRouteCommands(AppRoute.Login),
  profile: buildRouteCommands(AppRoute.Profile),
} as const;
