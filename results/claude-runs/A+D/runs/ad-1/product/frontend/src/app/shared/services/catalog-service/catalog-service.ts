import { Service, Signal } from '@angular/core';
import { HttpResourceRef, httpResource } from '@angular/common/http';
import { buildApiPath } from '@core/http/build-api-path.util';
import {
  Destinations,
  HotelDetails,
  HotelPage,
  PopularHotels,
  RoomOffers,
} from '@shared/api/generated/api-models';
import { CatalogEndpoint } from '@shared/models/catalog-endpoint.enum';

/** Query parameters as the API takes them; an absent one is not sent. */
export type CatalogQuery = Readonly<
  Record<string, string | number | readonly string[] | undefined>
>;

/** The query without its empty values, so `undefined` never reaches the URL. */
function dropEmpty(query: CatalogQuery): Record<string, string | number | readonly string[]> {
  return Object.fromEntries(
    Object.entries(query).filter(
      (entry): entry is [string, string | number | readonly string[]] =>
        entry[1] !== undefined &&
        entry[1] !== '' &&
        !(Array.isArray(entry[1]) && entry[1].length === 0)
    )
  );
}

/**
 * The public catalog (BKG-HOME-001, BKG-RES-001, BKG-RES-002): reads only, as resources of their
 * parameters (FE-STATE-04); a parameter that is `undefined` sends no request.
 */
@Service()
export class CatalogService {
  readPopular(limit: number): HttpResourceRef<PopularHotels | undefined> {
    return httpResource<PopularHotels>(() => ({
      url: CatalogEndpoint.PopularHotels,
      params: { limit },
    }));
  }

  readDestinations(): HttpResourceRef<Destinations | undefined> {
    return httpResource<Destinations>(() => CatalogEndpoint.Destinations);
  }

  readHotels(query: Signal<CatalogQuery | undefined>): HttpResourceRef<HotelPage | undefined> {
    return httpResource<HotelPage>(() => {
      const params = query();
      return params ? { url: CatalogEndpoint.Hotels, params: dropEmpty(params) } : undefined;
    });
  }

  readHotel(id: Signal<string | undefined>): HttpResourceRef<HotelDetails | undefined> {
    return httpResource<HotelDetails>(() => {
      const hotelId = id();
      return hotelId ? buildApiPath(CatalogEndpoint.Hotel, { id: hotelId }) : undefined;
    });
  }

  readOffers(
    request: Signal<{ hotelId: string; query: CatalogQuery } | undefined>
  ): HttpResourceRef<RoomOffers | undefined> {
    return httpResource<RoomOffers>(() => {
      const value = request();
      return value
        ? {
            url: buildApiPath(CatalogEndpoint.RoomOffers, { id: value.hotelId }),
            params: dropEmpty(value.query),
          }
        : undefined;
    });
  }
}
