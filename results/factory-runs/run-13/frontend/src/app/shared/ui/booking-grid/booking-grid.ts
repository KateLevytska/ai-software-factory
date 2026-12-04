import { Component, input } from '@angular/core';

/**
 * The front desk's grid of booking cards (`ht-booking-grid`): one column on phones, two from `md`,
 * three from `xl`. Its children are `<li>`s, each holding a `ht-booking-card` `desk` or a
 * `ht-skeleton-card` `desk`. The host has no box of its own, so the `<ul>` is the root.
 */
@Component({
  selector: 'ht-booking-grid',
  templateUrl: './booking-grid.html',
  host: { class: 'contents' },
})
export class BookingGrid {
  /** The cards are still loading: the list says `aria-busy` while the skeletons stand in their place. */
  readonly busy = input(false);
}
