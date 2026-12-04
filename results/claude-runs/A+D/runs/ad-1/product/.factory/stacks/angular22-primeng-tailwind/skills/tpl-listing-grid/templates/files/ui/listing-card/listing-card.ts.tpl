import { Component, input } from '@angular/core';
import { Params, RouterLink } from '@angular/router';
import { CoverPhoto } from '../cover-photo/cover-photo';

/**
 * A card of a catalog (pattern resource-catalog: a resource, e.g. a hotel) on a 70 % opaque surface: the item's photo
 * — on top on phones, on the left from md —, its heading as the one link to the item's page that
 * covers the card, its facts (projected content) and a footer (projected `cardFooter`: price and
 * View) whose controls stay above the covering link.
 */
@Component({
  selector: '__prefix__-listing-card',
  imports: [RouterLink, CoverPhoto],
  templateUrl: './listing-card.html',
  // The card fills its cell, so the cards of a row are one height (DEF-DS-05).
  host: { class: 'block h-full' },
})
export class ListingCard {
  readonly heading = input.required<string>();
  /** The item's photo (absolute or from the API); without one the scrim colour stays. */
  readonly photo = input<string | null>(null);
  /** The item's page. */
  readonly link = input.required<string>();
  /** What the item's page keeps of the search (dates, guests). */
  readonly linkQuery = input<Params>({});
}
