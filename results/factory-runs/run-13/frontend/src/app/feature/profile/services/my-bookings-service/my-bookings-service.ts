import { LOCALE_ID, Service, Signal, computed, inject } from '@angular/core';
import { HttpClient, httpResource } from '@angular/common/http';
import { buildApiPath } from '@core/http/build-api-path.util';
import type { Observable } from 'rxjs';
import type { Booking, BookingPage, HotelDetails, Review } from '@shared/api/generated/api-models';
import { FIRST_PAGE } from '../../my-bookings.config';
import { BookingEndpoint } from '@shared/models/booking-endpoint.enum';
import { HotelEndpoint } from '@shared/models/hotel-endpoint.enum';
import type { ScoreText } from '@shared/models/score-text.model';
import { describeScore } from '@shared/utils/describe-score.util';
import type {
  MyBookingDetailsViewModel,
  MyBookingsParams,
  MyBookingsListViewModel,
  ReviewChange,
} from '../../models/my-bookings.model';
import { buildReviewRequest } from '../../utils/build-review-request.util';
import { toMyBookingDetails } from '../../utils/to-my-booking-details.util';
import { toMyBookingsList } from '../../utils/to-my-bookings-list.util';

/** Reads the customer's own bookings through the API (UC-8, BKG-AUTH-001); the base URL is the interceptor's (FE-DATA-01 … FE-DATA-05). */
@Service()
export class MyBookingsService {
  private readonly locale = inject(LOCALE_ID);
  private readonly http = inject(HttpClient);

  /** The page of the tab the section asks, in the API's order; it asks again whenever the tab or the page changes (FE-STATE-04). */
  createListResource(params: Signal<MyBookingsParams>) {
    // Only the tab and the page ask the list: opening or closing a booking's details must not read it again.
    const listParams = computed(() => ({ tab: params().tab, page: params().page }), {
      equal: (previous, next) => previous.tab === next.tab && previous.page === next.page,
    });
    return httpResource<MyBookingsListViewModel>(
      () => ({
        url: BookingEndpoint.List,
        params: { tab: listParams().tab, page: listParams().page - FIRST_PAGE },
      }),
      { parse: raw => toMyBookingsList(raw as BookingPage, this.locale) }
    );
  }

  /** Cancels the customer's booking (UC-10, BKG-LC-002): it answers the booking as it is now, `CANCELLED`; a closed window is a 409 naming the rule. */
  cancel(bookingId: string): Observable<Booking> {
    return this.http.post<Booking>(buildApiPath(BookingEndpoint.Cancel, { bookingId }), {});
  }

  /** The booking whose details are open; idle while none is. Another customer's booking is a 404. */
  createDetailsResource(params: Signal<MyBookingsParams>) {
    const openId = computed(() => params().bookingId);
    return httpResource<MyBookingDetailsViewModel>(
      () => {
        const bookingId = openId();
        return bookingId === null
          ? undefined
          : { url: buildApiPath(BookingEndpoint.Item, { bookingId }) };
      },
      { parse: raw => toMyBookingDetails(raw as Booking, this.locale) }
    );
  }

  /** Leaves the one review of a completed booking (UC-11, BKG-REV-001); another state or a second review is a 409, neither stars nor comment a 422. */
  review(bookingId: string, change: ReviewChange): Observable<Review> {
    return this.http.post<Review>(
      buildApiPath(BookingEndpoint.Review, { bookingId }),
      buildReviewRequest(change)
    );
  }

  /** The score of the hotel being reviewed, in words; idle while no hotel is, none while the hotel has no review (BKG-REV-001). */
  createHotelScoreResource(hotelId: Signal<string | null>) {
    return httpResource<ScoreText | null>(
      () => {
        const id = hotelId();
        return id === null ? undefined : { url: buildApiPath(HotelEndpoint.Item, { hotelId: id }) };
      },
      {
        parse: raw => {
          const hotel = raw as HotelDetails;
          return describeScore(hotel.score, hotel.reviewCount, this.locale);
        },
      }
    );
  }
}
