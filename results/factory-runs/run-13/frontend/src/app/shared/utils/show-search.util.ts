import type { Params, Router } from '@angular/router';
import { isSameQuery } from './is-same-query.util';

/** Where a search goes: the route, the query the page has now and the query of the search to show. */
export interface SearchTarget {
  readonly commands: readonly string[];
  readonly current: Params;
  readonly next: Params;
}

/** Shows a search: its address, or — when the page already is at that address — asks the API again instead of navigating. */
export function showSearch(router: Router, target: SearchTarget, reload: () => void): void {
  if (isSameQuery(target.next, target.current)) {
    reload();
    return;
  }
  void router.navigate([...target.commands], { queryParams: target.next });
}
