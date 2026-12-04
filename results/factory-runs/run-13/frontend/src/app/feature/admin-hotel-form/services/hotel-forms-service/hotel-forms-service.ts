import { Service, Signal, inject } from '@angular/core';
import { HttpClient, httpResource } from '@angular/common/http';
import { buildApiPath } from '@core/http/build-api-path.util';
import type { AdminHotel, HotelSave, ReceptionistPage } from '@shared/api/generated/api-models';
import { AdminHotelsEndpoint } from '@shared/models/admin-hotels-endpoint.enum';
import type { SelectOption } from '@shared/models/select-option.model';
import { formatFullName } from '@shared/utils/format-full-name.util';
import { ADMIN_HOTEL_FORM_CONFIG } from '../../admin-hotel-form.config';

/** Reads the hotel for its form, the receptionists to choose from, and saves the hotel with its photos in one request (UC-19, BKG-RES-003). */
@Service()
export class HotelFormsService {
  private readonly http = inject(HttpClient);

  /** The hotel of the form; stays idle while there is no id (a new hotel) and reads again when it changes (FE-STATE-04). */
  createHotelResource(hotelId: Signal<string | undefined>) {
    return httpResource<AdminHotel>(() => {
      const id = hotelId();
      return id === undefined ? undefined : buildApiPath(AdminHotelsEndpoint.Item, { hotelId: id });
    });
  }

  /** The active receptionists, by name, as options of the hotel's choice (BKG-STAFF-001). */
  createReceptionistsResource() {
    return httpResource<readonly SelectOption[]>(
      () => ({
        url: AdminHotelsEndpoint.Receptionists,
        params: { size: ADMIN_HOTEL_FORM_CONFIG.receptionistsListSize },
      }),
      {
        parse: raw =>
          (raw as ReceptionistPage).items.map(receptionist => ({
            value: receptionist.id,
            label: formatFullName(receptionist),
          })),
      }
    );
  }

  /** Adds the hotel with its photos and receptionists (`POST /admin/hotels`). */
  create(body: HotelSave) {
    return this.http.post<AdminHotel>(AdminHotelsEndpoint.List, body);
  }

  /** Saves the hotel, its photos and receptionists together (`PUT /admin/hotels/{hotelId}`). */
  update(hotelId: string, body: HotelSave) {
    return this.http.put<AdminHotel>(buildApiPath(AdminHotelsEndpoint.Item, { hotelId }), body);
  }
}
