import { Service, Signal, inject } from '@angular/core';
import { HttpClient, HttpResourceRef, httpResource } from '@angular/common/http';
import { Observable } from 'rxjs';
import { buildApiPath } from '@core/http/build-api-path.util';
import {
  AdminHotel,
  AdminHotels,
  AdminRoom,
  AdminRooms,
  HotelInput,
  RoomInput,
  StaffList,
} from '@shared/api/generated/api-models';
import { AdminHotelEndpoint } from '@shared/models/admin-hotel-endpoint.enum';

/** The admin's hotels and rooms (BKG-RES-003): reads as resources, writes as Observables. */
@Service()
export class AdminHotelService {
  private readonly http = inject(HttpClient);

  readHotels(): HttpResourceRef<AdminHotels | undefined> {
    return httpResource<AdminHotels>(() => AdminHotelEndpoint.Hotels);
  }

  readHotel(id: Signal<string | undefined>): HttpResourceRef<AdminHotel | undefined> {
    return httpResource<AdminHotel>(() => {
      const hotelId = id();
      return hotelId && buildApiPath(AdminHotelEndpoint.Hotel, { id: hotelId });
    });
  }

  readRooms(id: Signal<string | undefined>): HttpResourceRef<AdminRooms | undefined> {
    return httpResource<AdminRooms>(() => {
      const hotelId = id();
      return hotelId && buildApiPath(AdminHotelEndpoint.HotelRooms, { id: hotelId });
    });
  }

  /** The staff the hotel form assigns from: the active ones are filtered by the caller. */
  readStaff(): HttpResourceRef<StaffList | undefined> {
    return httpResource<StaffList>(() => AdminHotelEndpoint.Staff);
  }

  createHotel(input: HotelInput): Observable<AdminHotel> {
    return this.http.post<AdminHotel>(AdminHotelEndpoint.Hotels, input);
  }

  updateHotel(id: string, input: HotelInput): Observable<AdminHotel> {
    return this.http.put<AdminHotel>(buildApiPath(AdminHotelEndpoint.Hotel, { id }), input);
  }

  deleteHotel(id: string): Observable<void> {
    return this.http.delete<void>(buildApiPath(AdminHotelEndpoint.Hotel, { id }));
  }

  createRoom(hotelId: string, input: RoomInput): Observable<AdminRoom> {
    return this.http.post<AdminRoom>(
      buildApiPath(AdminHotelEndpoint.HotelRooms, { id: hotelId }),
      input
    );
  }

  updateRoom(id: string, input: RoomInput): Observable<AdminRoom> {
    return this.http.put<AdminRoom>(buildApiPath(AdminHotelEndpoint.Room, { id }), input);
  }

  deleteRoom(id: string): Observable<void> {
    return this.http.delete<void>(buildApiPath(AdminHotelEndpoint.Room, { id }));
  }
}
