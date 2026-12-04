import { Component, input, output } from '@angular/core';
import { ROOM_OFFER_LIST_TEXT, RoomOfferItem } from '../../models/room-offer-list.model';

/** Card of one room-offer item; reports selection through an output (FE-SPLIT-02). */
@Component({
  selector: 'acme-room-offer-card',
  templateUrl: './room-offer-card.html',
})
export class RoomOfferCard {
  readonly item = input.required<RoomOfferItem>();
  readonly selected = output<string>();

  protected readonly text = ROOM_OFFER_LIST_TEXT;
}
