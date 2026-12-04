import type { Params } from '@angular/router';

/** Whether two addresses' queries say the same: a page navigating to its own address asks again instead. */
export function isSameQuery(first: Params, second: Params): boolean {
  return JSON.stringify(first) === JSON.stringify(second);
}
