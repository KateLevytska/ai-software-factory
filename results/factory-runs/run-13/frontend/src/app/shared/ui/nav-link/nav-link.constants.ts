import type { IsActiveMatchOptions } from '@angular/router';

/** The classes of the `<a>` of `ht-nav-link`, as its template draws it (FE-UI-05): the current page is the one with `aria-current`. */
export const NAV_LINK_CLASS =
  'inline-flex h-control items-center border-b-2 border-transparent px-3 text-body font-medium text-text hover:bg-primary/10 focus-visible:outline-2 focus-visible:outline-focus aria-[current=page]:border-primary';

/**
 * What makes a menu item the current page: the same path, whatever the query, matrix parameters or
 * fragment — the hotels list with a search in its address is still the hotels list, so the item keeps
 * its `aria-current` and its edge.
 */
export const NAV_LINK_ACTIVE_OPTIONS: IsActiveMatchOptions = {
  paths: 'exact',
  queryParams: 'ignored',
  matrixParams: 'ignored',
  fragment: 'ignored',
};
