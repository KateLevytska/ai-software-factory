import { HotelSort } from '@shared/api/generated/api-models';

/** The search, the filters, the sort and the page of the list, as the URL keeps them (BKG-RES-002). */
export interface HotelsParams {
  readonly city?: string;
  readonly hotelId?: string;
  readonly checkIn?: string;
  readonly checkOut?: string;
  readonly guests?: number;
  readonly priceMin?: string;
  readonly priceMax?: string;
  readonly amenities: readonly string[];
  readonly sort: HotelSort;
  readonly page: number;
}

/** What the search form gives: a destination, a stay and a party. */
export interface HotelsSearchValue {
  readonly destination: string;
  readonly checkIn?: string;
  readonly checkOut?: string;
  readonly guests: number;
}

/** What the filters give. */
export interface HotelsFilterValue {
  readonly priceMin?: string;
  readonly priceMax?: string;
  readonly amenities: readonly string[];
  readonly sort: HotelSort;
}
