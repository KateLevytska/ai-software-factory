import { Service, Signal, inject } from '@angular/core';
import { HttpClient, HttpResourceRef, httpResource } from '@angular/common/http';
import { Observable } from 'rxjs';
import { buildApiPath } from '@core/http/build-api-path.util';
import {
  DeskBooking,
  DeskBookingInput,
  DeskBookingPage,
  DeskRoomOffers,
  DeskRooms,
  StayInput,
} from '@shared/api/generated/api-models';
import { DeskEndpoint } from '../../models/desk-endpoint.enum';
import { DeskChangeQuery, DeskListQuery, DeskRoomsQuery } from '../../models/desk-query.model';

/** The front desk's API (BKG-DESK-001): reads as resources, writes as Observables. */
@Service()
export class DeskService {
  private readonly http = inject(HttpClient);

  readBookings(query: Signal<DeskListQuery>): HttpResourceRef<DeskBookingPage | undefined> {
    return httpResource<DeskBookingPage>(() => ({
      url: DeskEndpoint.Bookings,
      params: { ...query() },
    }));
  }

  /** The rooms of every hotel the staff member serves, for the filter. */
  readRooms(): HttpResourceRef<DeskRooms | undefined> {
    return httpResource<DeskRooms>(() => DeskEndpoint.Rooms);
  }

  /** The free rooms of a hotel for a new booking. */
  readRoomOptions(
    query: Signal<DeskRoomsQuery | undefined>
  ): HttpResourceRef<DeskRoomOffers | undefined> {
    return httpResource<DeskRoomOffers>(() => {
      const params = query();
      return params && { url: DeskEndpoint.RoomOptions, params: { ...params } };
    });
  }

  /** The free rooms of the booking's hotel for its change, its own nights counted free. */
  readChangeOptions(
    query: Signal<DeskChangeQuery | undefined>
  ): HttpResourceRef<DeskRoomOffers | undefined> {
    return httpResource<DeskRoomOffers>(() => {
      const value = query();
      if (!value) return undefined;
      const { bookingId, ...params } = value;
      return { url: buildApiPath(DeskEndpoint.ChangeOptions, { id: bookingId }), params };
    });
  }

  read(id: string): Observable<DeskBooking> {
    return this.http.get<DeskBooking>(buildApiPath(DeskEndpoint.Booking, { id }));
  }

  create(input: DeskBookingInput): Observable<DeskBooking> {
    return this.http.post<DeskBooking>(DeskEndpoint.Bookings, input);
  }

  confirm(id: string): Observable<DeskBooking> {
    return this.http.post<DeskBooking>(buildApiPath(DeskEndpoint.Confirm, { id }), null);
  }

  askForCall(id: string): Observable<DeskBooking> {
    return this.http.post<DeskBooking>(buildApiPath(DeskEndpoint.RequestCall, { id }), null);
  }

  reject(id: string, reason: string): Observable<DeskBooking> {
    return this.http.post<DeskBooking>(buildApiPath(DeskEndpoint.Reject, { id }), { reason });
  }

  cancel(id: string): Observable<DeskBooking> {
    return this.http.post<DeskBooking>(buildApiPath(DeskEndpoint.Cancel, { id }), null);
  }

  change(id: string, input: StayInput): Observable<DeskBooking> {
    return this.http.put<DeskBooking>(buildApiPath(DeskEndpoint.Booking, { id }), input);
  }
}
