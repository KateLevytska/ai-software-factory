import { Service, Signal, inject } from '@angular/core';
import { HttpClient, HttpResourceRef, httpResource } from '@angular/common/http';
import { Observable } from 'rxjs';
import { buildApiPath } from '@core/http/build-api-path.util';
import {
  Booking,
  BookingInput,
  BookingPage,
  BookingTab,
  HotelChoices,
  Review,
  ReviewInput,
  RoomChoices,
  StayInput,
} from '@shared/api/generated/api-models';
import { BookingEndpoint } from '@shared/models/booking-endpoint.enum';

/** A change form's question: the stay and the party, in a city or at a hotel (BKG-LC-002). */
export interface ChangeOptionsQuery {
  readonly bookingId: string;
  readonly checkIn: string;
  readonly checkOut: string;
  readonly guests: number;
  readonly city?: string;
  readonly hotelId?: string;
}

/** A customer's bookings (BKG-LC-001/002, BKG-REV-001): reads as resources, writes as Observables. */
@Service()
export class BookingService {
  private readonly http = inject(HttpClient);

  book(input: BookingInput): Observable<Booking> {
    return this.http.post<Booking>(BookingEndpoint.Bookings, input);
  }

  readBookings(
    query: Signal<{ tab: BookingTab; page: number; size: number } | undefined>
  ): HttpResourceRef<BookingPage | undefined> {
    return httpResource<BookingPage>(() => {
      const params = query();
      return params ? { url: BookingEndpoint.Bookings, params: { ...params } } : undefined;
    });
  }

  read(id: string): Observable<Booking> {
    return this.http.get<Booking>(buildApiPath(BookingEndpoint.Booking, { id }));
  }

  change(id: string, input: StayInput): Observable<Booking> {
    return this.http.put<Booking>(buildApiPath(BookingEndpoint.Booking, { id }), input);
  }

  cancel(id: string): Observable<Booking> {
    return this.http.post<Booking>(buildApiPath(BookingEndpoint.Cancel, { id }), null);
  }

  review(id: string, input: ReviewInput): Observable<Review> {
    return this.http.post<Review>(buildApiPath(BookingEndpoint.Review, { id }), input);
  }

  /** The hotels of a city the change may move the booking to, its own nights free. */
  readHotelOptions(
    query: Signal<ChangeOptionsQuery | undefined>
  ): HttpResourceRef<HotelChoices | undefined> {
    return httpResource<HotelChoices>(() => {
      const value = query();
      if (!value?.city) return undefined;
      const { bookingId, city, checkIn, checkOut, guests } = value;
      return {
        url: buildApiPath(BookingEndpoint.HotelOptions, { id: bookingId }),
        params: { city, checkIn, checkOut, guests },
      };
    });
  }

  /** The free rooms of a hotel the change may take, its own nights free. */
  readRoomOptions(
    query: Signal<ChangeOptionsQuery | undefined>
  ): HttpResourceRef<RoomChoices | undefined> {
    return httpResource<RoomChoices>(() => {
      const value = query();
      if (!value?.hotelId) return undefined;
      const { bookingId, hotelId, checkIn, checkOut, guests } = value;
      return {
        url: buildApiPath(BookingEndpoint.RoomOptions, { id: bookingId }),
        params: { hotelId, checkIn, checkOut, guests },
      };
    });
  }
}
