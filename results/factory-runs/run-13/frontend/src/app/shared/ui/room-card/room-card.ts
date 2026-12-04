import { Component, input } from '@angular/core';
import { environment } from '@env/environment';
import { Photo } from '@shared/api/generated/api-models';
import { PRICE_TEXT } from '@shared/models/price-text.constants';
import { Badge } from '@shared/ui/badge/badge';
import { PhotoPlace } from '@shared/ui/photo/photo';

/**
 * The design system's room card (`ht-room-card`): a room's offer — the photo (inputs `photo` and
 * `photoAlt`: `ht-photo` shows the default picture without one), the name and category badge, the
 * facts, the features, the price per night and for the stay and an action. Slots: `title`,
 * `category`, `facts`, `features` (an `ht-amenity-list` `features`), `night`, `stay`, `nights`,
 * `action`. The host has no box of its own.
 */
@Component({
  selector: 'ht-room-card',
  imports: [Badge, PhotoPlace],
  templateUrl: './room-card.html',
  host: { class: 'contents' },
})
export class RoomCard {
  /** The room's photo as the API gives it; none shows the default picture. */
  readonly photo = input<Photo | null>(null);
  /** What the photo shows, for a person who cannot see it. */
  readonly photoAlt = input('');
  /** Where the photo's paths lie: the API unless told otherwise (a sample of the gallery lies on this site). */
  readonly origin = input<string>(environment.apiBaseUrl);

  protected readonly priceText = PRICE_TEXT;
}
