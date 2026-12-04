import { Component, input, output } from '@angular/core';
import { ListView } from '@shared/models/list-view.enum';
import { ButtonVariant } from '@shared/models/button-variant.enum';
import type { RoomOfferViewModel } from '@shared/models/room-offers.model';
import { SkeletonCardVariant } from '@shared/models/skeleton-card-variant.enum';
import { Alert } from '@shared/ui/alert/alert';
import { Button } from '@shared/ui/button/button';
import { EmptyState } from '@shared/ui/empty-state/empty-state';
import { ErrorState } from '@shared/ui/error-state/error-state';
import { Icon } from '@shared/ui/icon/icon';
import { RoomList } from '@shared/ui/room-list/room-list';
import { RoomOfferCard } from '@shared/ui/room-offer-card/room-offer-card';
import { SkeletonCard } from '@shared/ui/skeleton-card/skeleton-card';
import { listRange } from '@shared/utils/list-range.util';
import { CHANGE_FORM_CONFIG } from '@shared/config/change-form.config';
import { CHANGE_FORM_TEXT } from '@shared/models/change-form.constants';

/**
 * The room step's choice (UC-9): the rooms free for the stay, each a room card with «Обрати» (the
 * chosen one says «Обрано»), the loading, empty and failed states, and the message when the chosen
 * room was taken meanwhile (BKG-INV-001). It reports the room picked and the retry; the page reads.
 */
@Component({
  selector: 'ht-change-rooms',
  imports: [Alert, Button, EmptyState, ErrorState, Icon, RoomList, RoomOfferCard, SkeletonCard],
  templateUrl: './change-rooms.html',
  host: { class: 'contents' },
})
export class ChangeRooms {
  readonly view = input.required<ListView>();
  readonly offers = input.required<readonly RoomOfferViewModel[]>();
  readonly chosenId = input<string | null>(null);
  /** The name of the room that was taken meanwhile; none while no change was refused for it. */
  readonly takenRoom = input<string | null>(null);
  /** What to do about it, in the page's words (the customer's and the front desk's differ). */
  readonly takenHint = input('');
  readonly picked = output<RoomOfferViewModel>();
  readonly retried = output();

  protected readonly text = CHANGE_FORM_TEXT;
  protected readonly choices = ListView;
  protected readonly secondary = ButtonVariant.Secondary;
  protected readonly skeletonVariant = SkeletonCardVariant.Room;
  protected readonly skeletons = listRange(1, CHANGE_FORM_CONFIG.skeletonCount);
}
