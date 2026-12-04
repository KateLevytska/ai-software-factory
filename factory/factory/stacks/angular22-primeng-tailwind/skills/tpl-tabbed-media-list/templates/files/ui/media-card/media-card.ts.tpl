import { Component, input, output } from '@angular/core';
import { CoverPhoto } from '../cover-photo/cover-photo';

/**
 * A card of a list on a photo page (a booking, a room): the item's photo — on top on phones, on
 * the left from md —, its heading and facts (projected content) and an aside (projected
 * `cardAside`: state, price, action), on a 70 % opaque surface; the photo is opaque. An `openable`
 * card opens the item's details: its heading is a button that covers the card, the aside's own
 * controls stay above it.
 */
@Component({
  selector: '__prefix__-media-card',
  imports: [CoverPhoto],
  templateUrl: './media-card.html',
  host: { class: 'block h-full' },
})
export class MediaCard {
  readonly heading = input.required<string>();
  /** The item's photo (absolute or from the API); without one the scrim colour stays. */
  readonly photo = input<string | null>(null);
  /** A click anywhere on the card opens the item's details (`opened`). */
  readonly openable = input(false);
  readonly opened = output<void>();

  protected open(): void {
    this.opened.emit();
  }
}
