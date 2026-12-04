import { LOCALE_ID, Service, Signal, inject } from '@angular/core';
import { HttpClient, httpResource } from '@angular/common/http';
import { map, type Observable } from 'rxjs';
import { buildApiPath } from '@core/http/build-api-path.util';
import {
  DeskAction,
  type BookingChange,
  type DeskBooking,
  type DeskBookingCreate,
  type DeskBookingPage,
  type DeskHotelList,
  type Rejection,
  type RoomOfferPage,
} from '@shared/api/generated/api-models';
import type { BookingChangeStart } from '@shared/models/booking-change.model';
import type { RoomListViewModel } from '@shared/models/room-offers.model';
import { buildChoiceParams } from '@shared/utils/build-choice-params.util';
import { toRoomOffers } from '@shared/utils/to-room-offers.util';
import { HotelEndpoint } from '@shared/models/hotel-endpoint.enum';
import { ANSWER_ENDPOINTS } from '../../models/answer.constants';
import { DeskEndpoint } from '../../models/desk-endpoint.enum';
import type {
  AnswerAction,
  DeskCriteria,
  DeskHotelsViewModel,
  DeskListViewModel,
  DeskRoomParams,
  DeskCardViewModel,
} from '../../models/desk.model';
import type { NewBookingRoomParams } from '../../models/new-booking.model';
import { buildDeskParams } from '../../utils/build-desk-params.util';
import { toDeskCard } from '../../utils/to-desk-card.util';
import { toDeskChangeStart } from '../../utils/to-desk-change-start.util';
import { toDeskHotels } from '../../utils/to-desk-hotels.util';
import { toDeskList } from '../../utils/to-desk-list.util';

/** Reads the bookings and the hotels of the receptionist through the API (BKG-DESK-001); the base URL is the interceptor's (FE-DATA-01 … FE-DATA-05). */
@Service()
export class DeskService {
  private readonly locale = inject(LOCALE_ID);
  private readonly http = inject(HttpClient);

  /**
   * The page of bookings the filter asks; idle while a booking of a notification is opened. It asks
   * again whenever the criteria change (FE-STATE-04).
   */
  createBookingsResource(criteria: Signal<DeskCriteria>) {
    return httpResource<DeskListViewModel>(
      () => {
        const asked = criteria();
        return asked.bookingId === null
          ? { url: DeskEndpoint.Bookings, params: buildDeskParams(asked) }
          : undefined;
      },
      { parse: raw => toDeskList(raw as DeskBookingPage, this.locale) }
    );
  }

  /** The booking of a notification as a list of one; idle while the filter's list is asked. */
  createOpenedBookingResource(criteria: Signal<DeskCriteria>) {
    return httpResource<DeskListViewModel>(
      () => {
        const { bookingId } = criteria();
        return bookingId === null
          ? undefined
          : { url: buildApiPath(DeskEndpoint.Booking, { bookingId }) };
      },
      {
        parse: raw => ({
          items: [toDeskCard(raw as DeskBooking, this.locale)],
          total: 1,
          pageCount: 1,
        }),
      }
    );
  }

  /**
   * The receptionist's answer to a booking (UC-16): confirms it, asks for a call or rejects it with
   * the reason (trimmed); answers the booking as it is now.
   */
  answer(bookingId: string, action: AnswerAction, reason: string | null) {
    const body: Rejection | null =
      action === DeskAction.Reject ? { reason: (reason ?? '').trim() } : null;
    return this.http
      .post<DeskBooking>(buildApiPath(ANSWER_ENDPOINTS[action], { bookingId }), body)
      .pipe(map(booking => toDeskCard(booking, this.locale)));
  }

  /** The booking to change as its form opens it; another hotel's is a 404 (BKG-DESK-001). */
  createChangeStartResource(bookingId: Signal<string>) {
    return httpResource<BookingChangeStart>(
      () => ({ url: buildApiPath(DeskEndpoint.Booking, { bookingId: bookingId() }) }),
      { parse: raw => toDeskChangeStart(raw as DeskBooking, this.locale) }
    );
  }

  /** The rooms of the booking's own hotel free for the stay, the booking's own stay left out; idle while the stay is missing. */
  createRoomsResource(bookingId: Signal<string>, params: Signal<DeskRoomParams | undefined>) {
    return httpResource<RoomListViewModel>(
      () => {
        const choices = params();
        if (!choices) return undefined;
        return {
          url: buildApiPath(DeskEndpoint.Rooms, { bookingId: bookingId() }),
          params: buildChoiceParams(choices),
        };
      },
      { parse: raw => toRoomOffers(raw as RoomOfferPage, this.locale) }
    );
  }

  /** The receptionist's change (UC-17): the booking keeps its state; a taken room or a closed window is a 409. */
  change(bookingId: string, request: BookingChange): Observable<DeskCardViewModel> {
    return this.http
      .put<DeskBooking>(buildApiPath(DeskEndpoint.Booking, { bookingId }), request)
      .pipe(map(booking => toDeskCard(booking, this.locale)));
  }

  /** The rooms of a hotel the receptionist serves that are free for the stay and the guests (UC-18); idle until the hotel, the stay and the guests are known. */
  createFreeRoomsResource(params: Signal<NewBookingRoomParams | undefined>) {
    return httpResource<RoomListViewModel>(
      () => {
        const asked = params();
        if (!asked) return undefined;
        return {
          url: buildApiPath(HotelEndpoint.Rooms, { hotelId: asked.hotelId }),
          params: buildChoiceParams(asked),
        };
      },
      { parse: raw => toRoomOffers(raw as RoomOfferPage, this.locale) }
    );
  }

  /** The receptionist books a free room for a customer or a visitor (UC-18); the booking starts CONFIRMED, and a room taken meanwhile is a 409. */
  create(request: DeskBookingCreate): Observable<DeskCardViewModel> {
    return this.http
      .post<DeskBooking>(DeskEndpoint.Bookings, request)
      .pipe(map(booking => toDeskCard(booking, this.locale)));
  }

  /** The hotels the receptionist serves now, with their rooms. */
  createHotelsResource() {
    return httpResource<DeskHotelsViewModel>(() => ({ url: DeskEndpoint.Hotels }), {
      parse: raw => toDeskHotels(raw as DeskHotelList),
    });
  }
}
