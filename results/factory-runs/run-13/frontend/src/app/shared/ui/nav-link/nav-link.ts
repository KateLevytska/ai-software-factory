import { Component, input } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { NAV_LINK_ACTIVE_OPTIONS, NAV_LINK_CLASS } from './nav-link.constants';

/**
 * An item of the header's menu (`ht-nav-link`): an `<a>` whose page is the current one gets
 * `aria-current="page"` and, through it, the bottom edge in the primary colour. The words are the
 * content. The host has no box of its own: the `<a>` is the template's root.
 */
@Component({
  selector: 'ht-nav-link',
  imports: [RouterLink, RouterLinkActive],
  templateUrl: './nav-link.html',
  host: { class: 'contents' },
})
export class NavLink {
  /** The route the item opens, as router commands. */
  readonly link = input.required<readonly string[]>();

  protected readonly rootClass = NAV_LINK_CLASS;
  protected readonly activeOptions = NAV_LINK_ACTIVE_OPTIONS;
}
