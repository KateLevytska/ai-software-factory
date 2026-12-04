import { readQueryText } from '@shared/utils/read-query-text.util';
import { readStayRange } from '@shared/utils/read-stay-range.util';
import { EMPTY_SEARCH_CRITERIA } from '../models/hotels-defaults.constants';
import { HotelsQueryParam } from '../models/hotels-query-param.enum';
import type { HotelSearchCriteria, RawSearchQuery } from '../models/hotels.model';
import { listAmenities } from './list-amenities.util';
import { readHotelSort } from './read-hotel-sort.util';

const readNumber = (raw: RawSearchQuery, param: HotelsQueryParam, least: number): number | null => {
  const text = readQueryText(raw, param);
  const number = text === null ? Number.NaN : Number(text);
  return Number.isFinite(number) && number >= least ? number : null;
};

/**
 * What the page's URL asks (AC-2): the same address always reads as the same search. A value that
 * means nothing — a stranger's amenity, a day written wrongly, one date without the other — is left
 * out, so an address typed by hand never breaks the page; a number out of its range is kept, for the
 * API to refuse at its field (AC-4).
 */
export function readSearchCriteria(raw: RawSearchQuery): HotelSearchCriteria {
  const checkIn = readQueryText(raw, HotelsQueryParam.CheckIn);
  const checkOut = readQueryText(raw, HotelsQueryParam.CheckOut);
  const hotelId = readQueryText(raw, HotelsQueryParam.HotelId);
  const guests = readNumber(raw, HotelsQueryParam.Guests, 0);
  return {
    city: hotelId === null ? readQueryText(raw, HotelsQueryParam.City) : null,
    hotelId,
    stay: readStayRange(checkIn, checkOut),
    guests: guests === null ? EMPTY_SEARCH_CRITERIA.guests : Math.trunc(guests),
    priceFrom: readNumber(raw, HotelsQueryParam.PriceFrom, 0),
    priceTo: readNumber(raw, HotelsQueryParam.PriceTo, 0),
    amenities: listAmenities(raw[HotelsQueryParam.Amenities]),
    sort: readHotelSort(readQueryText(raw, HotelsQueryParam.Sort)),
    page: Math.max(1, Math.trunc(readNumber(raw, HotelsQueryParam.Page, 1) ?? 1)),
  };
}
