import { Service, LOCALE_ID, inject } from '@angular/core';
import { httpResource } from '@angular/common/http';
import type { PopularHotelList } from '@shared/api/generated/api-models';
import { HOME_CONFIG } from '../../home.config';
import { PopularHotelsEndpoint } from '../../models/popular-hotels-endpoint.enum';
import type { PopularHotelViewModel } from '../../models/popular-hotels.model';
import { toPopularHotels } from '../../utils/to-popular-hotels.util';

/** Reads the most booked hotels with their rooms free tonight (BKG-HOME-001); the base URL is the interceptor's (FE-DATA-01 … FE-DATA-05). */
@Service()
export class PopularHotelsService {
  private readonly locale = inject(LOCALE_ID);

  /** The popular hotels as the cards show them; `reload()` asks again after a failure (FE-STATE-04). */
  listResource() {
    return httpResource<PopularHotelViewModel[]>(
      () => ({ url: PopularHotelsEndpoint.List, params: { limit: HOME_CONFIG.popularLimit } }),
      {
        parse: raw =>
          toPopularHotels(raw as PopularHotelList, this.locale, HOME_CONFIG.popularLimit),
      }
    );
  }
}
