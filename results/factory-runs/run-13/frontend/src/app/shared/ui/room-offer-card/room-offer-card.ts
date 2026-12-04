import { Component, input } from '@angular/core';
import { AmenityListVariant } from '@shared/models/amenity-list-variant.enum';
import type { RoomOfferViewModel } from '@shared/models/room-offers.model';
import { AmenityList } from '@shared/ui/amenity-list/amenity-list';
import { RoomCard } from '../room-card/room-card';

/**
 * A room's offer as `ht-room-card` draws it (UC-3, UC-9): the photo, the name and category, the facts,
 * the features and the prices, all from one `offer` already in words. The action, if the screen has one
 * («Обрати»), is the content with `slot="action"`. The host has no box of its own.
 */
@Component({
  selector: 'ht-room-offer-card',
  imports: [AmenityList, RoomCard],
  templateUrl: './room-offer-card.html',
  host: { class: 'contents' },
})
export class RoomOfferCard {
  readonly offer = input.required<RoomOfferViewModel>();

  protected readonly featuresVariant = AmenityListVariant.Features;
}
