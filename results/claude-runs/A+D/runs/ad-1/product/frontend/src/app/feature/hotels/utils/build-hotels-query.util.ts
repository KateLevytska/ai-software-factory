import { PRODUCT_CONFIG } from '@core/config/product.config';
import { CatalogQuery } from '@shared/services/catalog-service/catalog-service';
import { HotelsParams } from '../models/hotels-params.model';

/** The API's query of the list's parameters, a page of `domain.pages.hotels` (BKG-RES-002). */
export function buildHotelsQuery(params: HotelsParams): CatalogQuery {
  const stay = params.checkIn && params.checkOut;
  return {
    city: params.city,
    hotelId: params.hotelId,
    checkIn: stay ? params.checkIn : undefined,
    checkOut: stay ? params.checkOut : undefined,
    guests: params.guests,
    priceMin: params.priceMin,
    priceMax: params.priceMax,
    amenities: params.amenities,
    sort: params.sort,
    page: params.page,
    size: PRODUCT_CONFIG.domain.pages.hotels,
  };
}
