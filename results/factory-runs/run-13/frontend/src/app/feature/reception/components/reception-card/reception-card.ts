import { Component, computed, input, output, signal } from '@angular/core';
import { DeskAction } from '@shared/api/generated/api-models';
import { BookingCardVariant } from '@shared/models/booking-card-variant.enum';
import type { MenuAction } from '@shared/models/menu-action.model';
import { BookingCard } from '@shared/ui/booking-card/booking-card';
import { Badge } from '@shared/ui/badge/badge';
import { Button } from '@shared/ui/button/button';
import { Icon } from '@shared/ui/icon/icon';
import { Menu } from '@shared/ui/menu/menu';
import { DESK_ACTION_WORDS } from '@shared/models/booking-words.constants';
import { ButtonVariant } from '@shared/models/button-variant.enum';
import type { DeskActionRequest, DeskCardViewModel } from '../../models/desk.model';
import { ACTION_VARIANTS, MENU_PICTOGRAMS, RECEPTION_TEXT } from '../../models/reception.constants';
import { splitDeskActions } from '../../utils/split-desk-actions.util';

/**
 * One booking of the front desk (`ht-booking-card` `desk`): the state on its own line, the period,
 * the hotel (only for one who serves several), the room, the guests, the customer or the visitor and
 * the phone when there is one, then the actions the API offers by state — buttons, and «Ще» for the
 * rest. Choosing an action reports the booking and the action; the page answers it.
 */
@Component({
  selector: 'ht-reception-card',
  imports: [Badge, BookingCard, Button, Icon, Menu],
  templateUrl: './reception-card.html',
  host: { class: 'contents' },
})
export class ReceptionCard {
  readonly booking = input.required<DeskCardViewModel>();
  /** The hotel is told on the card only to one who serves several. */
  readonly showHotel = input(false);
  readonly actionRequested = output<DeskActionRequest>();

  protected readonly text = RECEPTION_TEXT;
  protected readonly variant = BookingCardVariant.Desk;
  protected readonly secondary = ButtonVariant.Secondary;
  protected readonly menuOpen = signal(false);
  private readonly split = computed(() => splitDeskActions(this.booking().actions));
  protected readonly buttons = computed(() =>
    this.split().buttons.map(action => ({
      action,
      label: DESK_ACTION_WORDS[action],
      variant: ACTION_VARIANTS[action],
      name: RECEPTION_TEXT.actionOf(DESK_ACTION_WORDS[action], this.booking().guestName),
    }))
  );
  protected readonly menuActions = computed<MenuAction[]>(() =>
    this.split().menu.map(action => ({
      key: action,
      label: DESK_ACTION_WORDS[action],
      icon: MENU_PICTOGRAMS[action] ?? '',
      danger: action === DeskAction.Cancel,
    }))
  );
  protected readonly menuButtonName = computed(() =>
    RECEPTION_TEXT.moreOf(this.booking().guestName)
  );

  protected emitAction(action: DeskAction | string): void {
    this.actionRequested.emit({ bookingId: this.booking().id, action: action as DeskAction });
  }
}
