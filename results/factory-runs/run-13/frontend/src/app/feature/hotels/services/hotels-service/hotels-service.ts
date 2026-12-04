import { Service, LOCALE_ID, Signal, inject } from '@angular/core';
import { httpResource } from '@angular/common/http';
import type { HotelCardPage } from '@shared/api/generated/api-models';
import { HotelsEndpoint } from '../../models/hotels-endpoint.enum';
import type { HotelListViewModel, HotelSearchCriteria } from '../../models/hotels.model';
import { buildSearchParams } from '../../utils/build-search-params.util';
import { toHotelList } from '../../utils/to-hotel-list.util';

/** Reads the hotels of a search through the API (BKG-RES-002); the base URL is the interceptor's (FE-DATA-01 … FE-DATA-05). */
@Service()
export class HotelsService {
  private readonly locale = inject(LOCALE_ID);

  /** The page of hotels for `criteria`; stays idle while it is undefined, and asks again whenever it changes (FE-STATE-04). */
  searchResource(criteria: Signal<HotelSearchCriteria | undefined>) {
    return httpResource<HotelListViewModel>(
      () => {
        const search = criteria();
        return search
          ? { url: HotelsEndpoint.Search, params: buildSearchParams(search) }
          : undefined;
      },
      { parse: raw => toHotelList(raw as HotelCardPage, this.locale) }
    );
  }
}
