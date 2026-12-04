import { Service, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import type { Booking, BookingCreate } from '@shared/api/generated/api-models';
import { BookingEndpoint } from '@shared/models/booking-endpoint.enum';
import type { RoomSelection } from '../../models/rooms.model';

/** Books a room for a stay (`POST /bookings`, UC-7); the base URL is the interceptor's (FE-DATA-01 … FE-DATA-05). */
@Service()
export class BookingsService {
  private readonly http = inject(HttpClient);

  /**
   * The customer books the room of `selection`; the booking waits for the hotel (BKG-LC-001). `phone`
   * is sent only when the account has none, and the API keeps it in the account.
   */
  create(selection: RoomSelection, phone?: string): Observable<void> {
    const { room, stay, guests } = selection;
    const body: BookingCreate = {
      roomId: room.id,
      checkIn: stay.checkIn,
      checkOut: stay.checkOut,
      guests,
      ...(phone ? { phone } : {}),
    };
    return this.http.post<Booking>(BookingEndpoint.List, body).pipe(map(() => undefined));
  }
}
