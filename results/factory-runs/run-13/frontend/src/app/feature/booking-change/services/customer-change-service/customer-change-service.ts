import { Service, Signal, inject } from '@angular/core';
import { AppRoute } from '@core/routing/app-route.enum';
import type { BookingChange } from '@shared/api/generated/api-models';
import type { ChangeFlow, ChangeRoomParams } from '@shared/models/change-flow.model';
import { BOOKING_CHANGE_TEXT, CHANGE_STEP_TEXT } from '../../models/booking-change.constants';
import { ChangeStep } from '@shared/models/change-step.enum';
import { BookingChangeService } from '../booking-change-service/booking-change-service';

/** The customer's change form (UC-9): city and hotel are chosen again, and the booking goes through the customer's API. */
@Service()
export class CustomerChangeService implements ChangeFlow {
  private readonly service = inject(BookingChangeService);

  readonly chooses = true;
  readonly text = BOOKING_CHANGE_TEXT;
  readonly stepText = {
    [ChangeStep.Stay]: CHANGE_STEP_TEXT[ChangeStep.Stay],
    [ChangeStep.Room]: CHANGE_STEP_TEXT[ChangeStep.Room],
  };
  readonly backLink = ['/', AppRoute.Profile];

  createBookingResource(bookingId: Signal<string>) {
    return this.service.createBookingResource(bookingId);
  }

  createRoomsResource(bookingId: Signal<string>, params: Signal<ChangeRoomParams | undefined>) {
    return this.service.createRoomsResource(bookingId, params);
  }

  change(bookingId: string, request: BookingChange) {
    return this.service.change(bookingId, request);
  }
}
