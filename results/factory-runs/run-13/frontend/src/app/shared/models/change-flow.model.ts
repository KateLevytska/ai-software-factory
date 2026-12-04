import type { Signal } from '@angular/core';
import type { HttpResourceRef } from '@angular/common/http';
import type { BookingChange } from '../api/generated/api-models';
import type { Observable } from 'rxjs';
import type { BookingChangeStart } from './booking-change.model';
import type { ChangeStep } from './change-step.enum';
import type { ChangeStepWords } from './change-step-words.model';
import type { RoomListViewModel } from './room-offers.model';
import type { StayRange } from './stay-range.model';

/** What the change form says that differs between the customer's and the front desk's (FE-TEXT-01). */
export interface ChangeFlowText {
  readonly notFoundHint: string;
  readonly windowClosedHint: string;
  readonly noticeTitle: string;
  readonly notice: string;
  readonly confirmQuestion: (price: string) => string;
  readonly savedHint: string;
  /** What to do once the chosen room was taken meanwhile. */
  readonly takenHint: string;
}

/** What the rooms of a change ask: the hotel the form holds, the stay and the guests. */
export interface ChangeRoomParams {
  readonly hotelId: string;
  readonly stay: StayRange;
  readonly guests: number;
}

/**
 * What the change form needs from the person who changes (UC-9, UC-17): the customer chooses the
 * city and the hotel again, the front desk's hotel is fixed; each reads and changes through its own
 * API, says its own hints and goes back to its own list. The route provides one (`CHANGE_FLOW`).
 */
export interface ChangeFlow {
  /** The city and the hotel are chosen again; false: the booking's hotel is fixed (BKG-DESK-001). */
  readonly chooses: boolean;
  readonly text: ChangeFlowText;
  readonly stepText: Readonly<Record<ChangeStep.Stay | ChangeStep.Room, ChangeStepWords>>;
  /** The list the person goes back to, and returns to once the booking is changed. */
  readonly backLink: readonly string[];
  createBookingResource(bookingId: Signal<string>): HttpResourceRef<BookingChangeStart | undefined>;
  createRoomsResource(
    bookingId: Signal<string>,
    params: Signal<ChangeRoomParams | undefined>
  ): HttpResourceRef<RoomListViewModel | undefined>;
  change(bookingId: string, request: BookingChange): Observable<unknown>;
}
