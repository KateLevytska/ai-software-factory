import { Component, input } from '@angular/core';
import { Icon } from '@shared/ui/icon/icon';
import { Link } from '@shared/ui/link/link';

/**
 * The start page's section (`ht-popular-hotels`): its heading, the link to the whole list and the
 * content under them (the mosaic, or a state in its place). The words and the route come from the
 * page; the host has no box of its own, so the `<section>` is the root.
 */
@Component({
  selector: 'ht-popular-hotels',
  imports: [Icon, Link],
  templateUrl: './popular-hotels.html',
  host: { class: 'contents' },
})
export class PopularHotels {
  /** The section's heading; it names the section for assistive technology too. */
  readonly heading = input.required<string>();
  /** The words of the link to the whole list. */
  readonly linkText = input.required<string>();
  /** The route the link opens, as router commands. */
  readonly link = input.required<readonly string[]>();
}
