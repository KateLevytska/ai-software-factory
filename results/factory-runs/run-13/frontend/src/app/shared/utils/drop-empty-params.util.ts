import type { Params } from '@angular/router';

/** The query without what is empty: a value that is `null` or `undefined` is not in the address. */
export function dropEmptyParams(query: Params): Params {
  return Object.fromEntries(
    Object.entries(query).filter(([, value]) => value !== null && value !== undefined)
  );
}
