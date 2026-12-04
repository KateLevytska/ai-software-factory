import { Component } from '@angular/core';
import { Icon } from '@shared/ui/icon/icon';

/**
 * The hotel at a glance (`ht-hotel-glance`): its name (slot `title`) and place (`place`) with a map
 * marker, and what the screen adds under them (the content): the room and the state of a booking, the
 * score of a review. Shared by the booking's details and the review dialog, so the two read alike.
 */
@Component({
  selector: 'ht-hotel-glance',
  imports: [Icon],
  templateUrl: './hotel-glance.html',
  host: { class: 'contents' },
})
export class HotelGlance {}
