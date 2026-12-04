import { HttpClient, httpResource } from '@angular/common/http';
import { LOCALE_ID, Service, Signal, inject } from '@angular/core';
import { buildApiPath } from '@core/http/build-api-path.util';
import type {
  Booking,
  BookingChange,
  DestinationPage,
  HotelOptionPage,
  RoomOfferPage,
} from '@shared/api/generated/api-models';
import { BookingEndpoint } from '@shared/models/booking-endpoint.enum';
import type { RoomListViewModel } from '@shared/models/room-offers.model';
import type { SelectOption } from '@shared/models/select-option.model';
import { toRoomOffers } from '@shared/utils/to-room-offers.util';
import type { Observable } from 'rxjs';
import { CHANGE_FORM_CONFIG } from '@shared/config/change-form.config';
import type { BookingChangeStart } from '@shared/models/booking-change.model';
import type { HotelChoicesParams, RoomChoicesParams } from '../../models/booking-change.model';
import { DestinationsEndpoint } from '@shared/models/destinations-endpoint.enum';
import { buildChoiceParams } from '@shared/utils/build-choice-params.util';
import { toChangeStart } from '@shared/utils/to-change-start.util';
import { toCityOptions } from '../../utils/to-city-options.util';
import { toAvailableHotelOptions } from '../../utils/to-available-hotel-options.util';

/** Reads the booking and the choices of its change form, and changes it (UC-9, BKG-LC-002); the base URL is the interceptor's. */
@Service()
export class BookingChangeService {
  private readonly http = inject(HttpClient);
  private readonly locale = inject(LOCALE_ID);

  /** The booking to change; another customer's is a 404 (BKG-AUTH-001). */
  createBookingResource(bookingId: Signal<string>) {
    return httpResource<BookingChangeStart>(
      () => ({ url: buildApiPath(BookingEndpoint.Item, { bookingId: bookingId() }) }),
      { parse: raw => toChangeStart(raw as Booking, (raw as Booking).canChange, this.locale) }
    );
  }

  /** The cities of the first step: the API's destinations that are cities. */
  createCitiesResource(enabled: boolean) {
    return httpResource<SelectOption[]>(
      () =>
        enabled
          ? { url: DestinationsEndpoint.List, params: { size: CHANGE_FORM_CONFIG.choicesSize } }
          : undefined,
      { parse: raw => toCityOptions(raw as DestinationPage) }
    );
  }

  /** The hotels of the city with a room free for the stay, the booking's own stay left out; idle while the steps before are missing. */
  createHotelsResource(bookingId: Signal<string>, params: Signal<HotelChoicesParams | undefined>) {
    return httpResource<SelectOption[]>(
      () => {
        const choices = params();
        if (!choices) return undefined;
        return {
          url: buildApiPath(BookingEndpoint.Hotels, { bookingId: bookingId() }),
          params: { city: choices.city, ...buildChoiceParams(choices) },
        };
      },
      { parse: raw => toAvailableHotelOptions(raw as HotelOptionPage) }
    );
  }

  /** The rooms of the hotel free for the stay, the booking's own stay left out; idle while the steps before are missing. */
  createRoomsResource(bookingId: Signal<string>, params: Signal<RoomChoicesParams | undefined>) {
    return httpResource<RoomListViewModel>(
      () => {
        const choices = params();
        if (!choices) return undefined;
        return {
          url: buildApiPath(BookingEndpoint.Rooms, { bookingId: bookingId() }),
          params: { hotelId: choices.hotelId, ...buildChoiceParams(choices) },
        };
      },
      { parse: raw => toRoomOffers(raw as RoomOfferPage, this.locale) }
    );
  }

  /** Changes the booking: it is `REQUESTED` again and the price is counted anew; a taken room or a closed window is a 409. */
  change(bookingId: string, request: BookingChange): Observable<Booking> {
    return this.http.put<Booking>(buildApiPath(BookingEndpoint.Item, { bookingId }), request);
  }
}
