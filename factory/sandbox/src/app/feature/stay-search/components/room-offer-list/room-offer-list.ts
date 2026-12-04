import { Component, input, output } from '@angular/core';
import { RoomOfferCard } from '../room-offer-card/room-offer-card';
import { ROOM_OFFER_LIST_TEXT, RoomOfferItem } from '../../models/room-offer-list.model';

/** Grid of room-offer cards with loading and empty states (FE-ERR-02). */
@Component({
  selector: 'acme-room-offer-list',
  imports: [RoomOfferCard],
  templateUrl: './room-offer-list.html',
})
export class RoomOfferList {
  readonly items = input.required<readonly RoomOfferItem[]>();
  readonly loading = input(false);
  readonly selected = output<string>();

  protected readonly text = ROOM_OFFER_LIST_TEXT;
}
