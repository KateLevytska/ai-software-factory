import { Service, Signal, inject } from '@angular/core';
import { AppRoute } from '@core/routing/app-route.enum';
import type { BookingChange } from '@shared/api/generated/api-models';
import type { ChangeFlow, ChangeRoomParams } from '@shared/models/change-flow.model';
import {
  RECEPTION_CHANGE_STEP_TEXT,
  RECEPTION_CHANGE_TEXT,
} from '../../models/reception-change.constants';
import { DeskService } from '../desk-service/desk-service';

/** The front desk's change form (UC-17): the booking's hotel is fixed, and the booking goes through the desk's API. */
@Service()
export class DeskChangeService implements ChangeFlow {
  private readonly desk = inject(DeskService);

  readonly chooses = false;
  readonly text = RECEPTION_CHANGE_TEXT;
  readonly stepText = RECEPTION_CHANGE_STEP_TEXT;
  readonly backLink = ['/', AppRoute.Reception];

  createBookingResource(bookingId: Signal<string>) {
    return this.desk.createChangeStartResource(bookingId);
  }

  createRoomsResource(bookingId: Signal<string>, params: Signal<ChangeRoomParams | undefined>) {
    return this.desk.createRoomsResource(bookingId, params);
  }

  change(bookingId: string, request: BookingChange) {
    return this.desk.change(bookingId, request);
  }
}
