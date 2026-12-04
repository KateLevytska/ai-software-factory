import { Service, Signal } from '@angular/core';
import { httpResource } from '@angular/common/http';
import { buildApiPath } from '@core/http/build-api-path.util';
import type { AdminHotel } from '@shared/api/generated/api-models';
import { AdminHotelsEndpoint } from '@shared/models/admin-hotels-endpoint.enum';

/** Reads the name of the hotel whose rooms an admin works with, for the lead of the rooms' pages (UC-20, BKG-RES-003). */
@Service()
export class HotelNameService {
  /** The hotel's name; stays idle while there is no id and reads again when it changes (FE-STATE-04). */
  createNameResource(hotelId: Signal<string | undefined>) {
    return httpResource<string>(
      () => {
        const id = hotelId();
        return id === undefined
          ? undefined
          : buildApiPath(AdminHotelsEndpoint.Item, { hotelId: id });
      },
      { parse: raw => (raw as AdminHotel).name }
    );
  }
}
