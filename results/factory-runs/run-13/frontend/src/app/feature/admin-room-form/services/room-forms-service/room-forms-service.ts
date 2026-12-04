import { Service, Signal, inject } from '@angular/core';
import { HttpClient, httpResource } from '@angular/common/http';
import { buildApiPath } from '@core/http/build-api-path.util';
import type { AdminRoom, RoomSave } from '@shared/api/generated/api-models';
import { AdminRoomsEndpoint } from '@shared/models/admin-rooms-endpoint.enum';

/** Reads the room for its form and saves the room with its photos in one request (UC-20, BKG-RES-003). */
@Service()
export class RoomFormsService {
  private readonly http = inject(HttpClient);

  /** The room of the form; stays idle while there is no id (a new room) and reads again when it changes (FE-STATE-04). */
  createRoomResource(roomId: Signal<string | undefined>) {
    return httpResource<AdminRoom>(() => {
      const id = roomId();
      return id === undefined ? undefined : buildApiPath(AdminRoomsEndpoint.Item, { roomId: id });
    });
  }

  /** Adds the room to its hotel with its photos (`POST /admin/hotels/{hotelId}/rooms`). */
  create(hotelId: string, body: RoomSave) {
    return this.http.post<AdminRoom>(buildApiPath(AdminRoomsEndpoint.List, { hotelId }), body);
  }

  /** Saves the room and its photos together (`PUT /admin/rooms/{roomId}`). */
  update(roomId: string, body: RoomSave) {
    return this.http.put<AdminRoom>(buildApiPath(AdminRoomsEndpoint.Item, { roomId }), body);
  }
}
