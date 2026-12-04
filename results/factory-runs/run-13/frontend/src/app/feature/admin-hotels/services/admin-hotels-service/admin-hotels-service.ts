import { LOCALE_ID, Service, Signal, inject } from '@angular/core';
import { HttpClient, httpResource } from '@angular/common/http';
import { buildApiPath } from '@core/http/build-api-path.util';
import type { AdminHotelPage } from '@shared/api/generated/api-models';
import { ADMIN_HOTELS_CONFIG } from '../../admin-hotels.config';
import { AdminHotelsEndpoint } from '@shared/models/admin-hotels-endpoint.enum';
import type { AdminHotelListViewModel } from '../../models/admin-hotels.model';
import { toAdminHotelList } from '../../utils/to-admin-hotel-list.util';

/** Reads and deletes the hotels of the admin's list through the API (BKG-RES-003); the base URL is the interceptor's (FE-DATA-01 … FE-DATA-05). */
@Service()
export class AdminHotelsService {
  private readonly http = inject(HttpClient);
  private readonly locale = inject(LOCALE_ID);

  /** The page of hotels (counted from 1), by name; asks again whenever `page` changes (FE-STATE-04). */
  listResource(page: Signal<number>) {
    return httpResource<AdminHotelListViewModel>(
      () => ({
        url: AdminHotelsEndpoint.List,
        params: { page: page() - 1, size: ADMIN_HOTELS_CONFIG.pageSize },
      }),
      { parse: raw => toAdminHotelList(raw as AdminHotelPage, this.locale) }
    );
  }

  /** Deletes the hotel and its rooms; 409 while a booking of it is not over (BKG-RES-003). */
  remove(hotelId: string) {
    return this.http.delete<void>(buildApiPath(AdminHotelsEndpoint.Item, { hotelId }));
  }
}
