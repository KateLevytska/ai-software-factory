import { Component, computed, input, output } from '@angular/core';
import { ButtonVariant } from '@shared/models/button-variant.enum';
import { SkeletonCardVariant } from '@shared/models/skeleton-card-variant.enum';
import { Button } from '@shared/ui/button/button';
import { EmptyState } from '@shared/ui/empty-state/empty-state';
import { ErrorState } from '@shared/ui/error-state/error-state';
import { RoomOfferCard } from '@shared/ui/room-offer-card/room-offer-card';
import { RoomList } from '@shared/ui/room-list/room-list';
import { SkeletonCard } from '@shared/ui/skeleton-card/skeleton-card';
import { listRange } from '@shared/utils/list-range.util';
import { HOTEL_CONFIG } from '../../hotel.config';
import { RoomsView } from '../../models/hotel-view.enum';
import { HOTEL_TEXT } from '../../models/hotel.constants';
import { ROOM_BOOKING_TEXT } from '../../models/room-booking.constants';
import type { RoomOfferViewModel } from '@shared/models/room-offers.model';

/**
 * What the search of a hotel's rooms shows (`hotel.html`, UC-3): no dates yet, loading, no free
 * room, a failed request with «Повторити», or the free rooms as cards — each with its own action:
 * «Забронювати», or «Докладніше» for a receptionist and an admin, who are not offered the booking.
 * It shows what it is given and says what the person pressed.
 */
@Component({
  selector: 'ht-room-results',
  imports: [Button, EmptyState, ErrorState, RoomList, RoomOfferCard, SkeletonCard],
  templateUrl: './room-results.html',
  host: { class: 'contents' },
})
export class RoomResults {
  readonly view = input.required<RoomsView>();
  readonly rooms = input<readonly RoomOfferViewModel[]>([]);
  /** «Знайдено 3 номери», in words. */
  readonly foundText = input('');
  /** The person may book; a receptionist and an admin only look. */
  readonly canBook = input(true);
  readonly retried = output();
  readonly opened = output<RoomOfferViewModel>();

  protected readonly text = HOTEL_TEXT;
  /** The word of every card's action: the booking, or the details for one who may not book. */
  protected readonly action = computed(() =>
    this.canBook() ? ROOM_BOOKING_TEXT.book : ROOM_BOOKING_TEXT.details
  );
  protected readonly views = RoomsView;
  protected readonly secondary = ButtonVariant.Secondary;
  protected readonly skeletonVariant = SkeletonCardVariant.Room;
  protected readonly skeletons = listRange(1, HOTEL_CONFIG.skeletonCount);
}
