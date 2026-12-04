import { LOCALE_ID, Service, Signal, inject } from '@angular/core';
import { httpResource } from '@angular/common/http';
import { buildApiPath } from '@core/http/build-api-path.util';
import type { HotelDetails } from '@shared/api/generated/api-models';
import { HotelEndpoint } from '@shared/models/hotel-endpoint.enum';
import type { HotelDetailsViewModel } from '../../models/hotel-details.model';
import { toHotelDetails } from '../../utils/to-hotel-details.util';

/** Reads a hotel's page through the API by its path only: the base URL is the interceptor's (BKG-RES-001, FE-DATA-01 … FE-DATA-05). */
@Service()
export class HotelDetailsService {
  private readonly locale = inject(LOCALE_ID);

  /** The hotel of `hotelId`; stays idle while there is none, and asks again whenever it changes (FE-STATE-04). */
  createHotelResource(hotelId: Signal<string | undefined>) {
    return httpResource<HotelDetailsViewModel>(
      () => {
        const id = hotelId();
        return id ? buildApiPath(HotelEndpoint.Item, { hotelId: id }) : undefined;
      },
      { parse: raw => toHotelDetails(raw as HotelDetails, this.locale) }
    );
  }
}
