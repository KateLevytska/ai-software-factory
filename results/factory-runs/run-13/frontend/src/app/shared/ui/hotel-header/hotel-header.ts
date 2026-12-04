import { Component, input } from '@angular/core';
import type { BreadcrumbItem } from '@shared/models/breadcrumb-item.model';
import { Breadcrumbs } from '@shared/ui/breadcrumbs/breadcrumbs';
import { Icon } from '@shared/ui/icon/icon';

/**
 * The head of a hotel's page (`ht-hotel-header`): the way back (`ht-breadcrumbs`: «Готелі» → the
 * hotel), the name with its stars, the place with the map marker. Slots: `title` (the heading
 * element, the page's `h1`), `stars` (`ht-stars`), `place` (the city and the country). The host has
 * no box of its own, so the `<header>` is the root.
 */
@Component({
  selector: 'ht-hotel-header',
  imports: [Breadcrumbs, Icon],
  templateUrl: './hotel-header.html',
  host: { class: 'contents' },
})
export class HotelHeader {
  /** The steps of the way back, the hotel itself last. */
  readonly crumbs = input.required<readonly BreadcrumbItem[]>();
}
