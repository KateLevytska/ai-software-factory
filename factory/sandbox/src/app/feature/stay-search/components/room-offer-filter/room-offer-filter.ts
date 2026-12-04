import { Component, input, linkedSignal, output } from '@angular/core';
import { FormField, form, max, min, required, submit, validate } from '@angular/forms/signals';
import { Button } from 'primeng/button';
import { InputText } from 'primeng/inputtext';
import { addDays } from '@shared/utils/add-days.util';
import { getTodayIn } from '@shared/utils/get-today-in.util';
import { StayRangeLimits, findStayRangeError } from '@shared/validators/stay-range.validator';
import { StayRangeError } from '@shared/models/stay-range-error.enum';
import {
  EMPTY_ROOM_OFFER_FILTER,
  ROOM_OFFER_LIST_TEXT,
  RoomOfferFilterValue,
} from '../../models/room-offer-list.model';
import { STAY_RULES } from '../../stay-search.config';

/**
 * Stay filter: dates in the hotel time zone, one shared period rule (BKG-INV-003),
 * party size limits (BKG-INV-002). Emits only valid filters, so an invalid stay
 * never triggers a search.
 */
@Component({
  selector: 'acme-room-offer-filter',
  imports: [FormField, Button, InputText],
  templateUrl: './room-offer-filter.html',
})
export class RoomOfferFilter {
  readonly value = input<RoomOfferFilterValue>(EMPTY_ROOM_OFFER_FILTER);
  readonly today = input<string>(getTodayIn(STAY_RULES.timeZone, new Date()));
  readonly applied = output<RoomOfferFilterValue>();

  protected readonly text = ROOM_OFFER_LIST_TEXT;
  protected readonly model = linkedSignal(() => this.value());
  protected readonly limits = (): StayRangeLimits => ({
    today: this.today(),
    maxAdvanceDays: STAY_RULES.maxAdvanceDays,
    maxNights: STAY_RULES.maxNights,
  });
  protected readonly filterForm = form(this.model, path => {
    required(path.checkIn, {
      message: ROOM_OFFER_LIST_TEXT.stayErrors[StayRangeError.CheckInRequired],
    });
    min(path.guests, STAY_RULES.minGuests, { message: ROOM_OFFER_LIST_TEXT.guestsRange });
    max(path.guests, STAY_RULES.maxGuests, { message: ROOM_OFFER_LIST_TEXT.guestsRange });
    validate(path.checkOut, ({ valueOf }) => {
      const error = findStayRangeError(
        valueOf(path.checkIn),
        valueOf(path.checkOut),
        this.limits()
      );
      return error ? { kind: error, message: ROOM_OFFER_LIST_TEXT.stayErrors[error] } : undefined;
    });
  });

  /** Moving check-in past check-out moves check-out to the next night instead of erroring. */
  protected onCheckInChange(): void {
    const { checkIn, checkOut } = this.model();
    if (checkIn && checkOut <= checkIn)
      this.model.update(current => ({ ...current, checkOut: addDays(checkIn, 1) }));
  }

  protected async apply(): Promise<void> {
    await submit(this.filterForm, async () => {
      this.applied.emit(this.model());
      return undefined;
    });
  }
}
