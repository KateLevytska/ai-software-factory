import { LOCALE_ID, Service, Signal, inject } from '@angular/core';
import { httpResource } from '@angular/common/http';
import { buildApiPath } from '@core/http/build-api-path.util';
import type { RoomOfferPage } from '@shared/api/generated/api-models';
import { HotelEndpoint } from '@shared/models/hotel-endpoint.enum';
import type { RoomListViewModel } from '@shared/models/room-offers.model';
import type { RoomSearchCriteria } from '../../models/rooms.model';
import { buildRoomParams } from '../../utils/build-room-params.util';
import { toRoomOffers } from '@shared/utils/to-room-offers.util';

/** Reads the rooms of a hotel that are free for a stay (BKG-RES-001); the base URL is the interceptor's (FE-DATA-01 … FE-DATA-05). */
@Service()
export class RoomsService {
  private readonly locale = inject(LOCALE_ID);

  /** The free rooms of `hotelId` for `criteria`; stays idle while either is missing or the criteria have no dates, and asks again whenever one changes (FE-STATE-04). */
  createRoomsResource(
    hotelId: Signal<string | undefined>,
    criteria: Signal<RoomSearchCriteria | undefined>
  ) {
    return httpResource<RoomListViewModel>(
      () => {
        const id = hotelId();
        const search = criteria();
        if (!id || !search?.stay) return undefined;
        return {
          url: buildApiPath(HotelEndpoint.Rooms, { hotelId: id }),
          params: buildRoomParams(search, search.stay),
        };
      },
      { parse: raw => toRoomOffers(raw as RoomOfferPage, this.locale) }
    );
  }
}
