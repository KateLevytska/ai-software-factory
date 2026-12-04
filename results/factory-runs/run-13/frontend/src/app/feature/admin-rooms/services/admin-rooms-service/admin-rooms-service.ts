import { LOCALE_ID, Service, Signal, inject } from '@angular/core';
import { HttpClient, httpResource } from '@angular/common/http';
import { buildApiPath } from '@core/http/build-api-path.util';
import type { AdminRoomPage } from '@shared/api/generated/api-models';
import { AdminRoomsEndpoint } from '@shared/models/admin-rooms-endpoint.enum';
import { ADMIN_ROOMS_CONFIG } from '../../admin-rooms.config';
import type { AdminRoomListViewModel } from '../../models/admin-rooms.model';
import { toAdminRoomList } from '../../utils/to-admin-room-list.util';

/** Reads the rooms of a hotel and deletes one through the API (UC-20, BKG-RES-003); the base URL is the interceptor's (FE-DATA-01 … FE-DATA-05). */
@Service()
export class AdminRoomsService {
  private readonly http = inject(HttpClient);
  private readonly locale = inject(LOCALE_ID);

  /** The hotel's rooms by name; idle without an id, and asks again whenever it changes (FE-STATE-04). */
  listResource(hotelId: Signal<string | undefined>) {
    return httpResource<AdminRoomListViewModel>(
      () => {
        const id = hotelId();
        return id === undefined
          ? undefined
          : {
              url: buildApiPath(AdminRoomsEndpoint.List, { hotelId: id }),
              params: { page: 0, size: ADMIN_ROOMS_CONFIG.listSize },
            };
      },
      { parse: raw => toAdminRoomList(raw as AdminRoomPage, this.locale) }
    );
  }

  /** Deletes the room; 409 while a booking of it is not over (BKG-RES-003). */
  remove(roomId: string) {
    return this.http.delete<void>(buildApiPath(AdminRoomsEndpoint.Item, { roomId }));
  }
}
