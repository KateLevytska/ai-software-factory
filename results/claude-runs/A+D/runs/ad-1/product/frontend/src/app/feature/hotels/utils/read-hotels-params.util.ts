import { HotelSort } from '@shared/api/generated/api-models';
import { HotelsParams } from '../models/hotels-params.model';

/** A query parameter as the URL gives it: absent, once or repeated. */
export type QueryValue = string | string[] | undefined;

const readFirst = (value: QueryValue): string | undefined =>
  (Array.isArray(value) ? value[0] : value) || undefined;

const readList = (value: QueryValue): readonly string[] => {
  if (Array.isArray(value)) return value;
  return value ? [value] : [];
};

const readCount = (value: QueryValue): number | undefined => {
  const count = Number(readFirst(value));
  return Number.isInteger(count) && count > 0 ? count : undefined;
};

/** The URL's query as the list's parameters; an unknown sort is the default one (BKG-RES-002). */
export function readHotelsParams(query: Readonly<Record<string, QueryValue>>): HotelsParams {
  const sort = readFirst(query['sort']);
  return {
    city: readFirst(query['city']),
    hotelId: readFirst(query['hotelId']),
    checkIn: readFirst(query['checkIn']),
    checkOut: readFirst(query['checkOut']),
    guests: readCount(query['guests']),
    priceMin: readFirst(query['priceMin']),
    priceMax: readFirst(query['priceMax']),
    amenities: readList(query['amenities']),
    sort: Object.values(HotelSort).find(value => value === sort) ?? HotelSort.PopularityDesc,
    page: readCount(query['page']) ?? 0,
  };
}
