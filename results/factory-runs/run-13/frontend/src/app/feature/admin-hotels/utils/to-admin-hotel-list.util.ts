import { buildRouteUrl } from '@core/routing/build-route-url.util';
import { AppRoute } from '@core/routing/app-route.enum';
import type { AdminHotelPage, AdminHotelRow } from '@shared/api/generated/api-models';
import { ROOM_WORDS } from '@shared/models/room-words.constants';
import { STAR_WORDS } from '@shared/models/star-words.constants';
import { findPluralNoun } from '@shared/utils/find-plural-noun.util';
import { AdminHotelSegment } from '../models/admin-hotel-segment.enum';
import type { AdminHotelListViewModel, AdminHotelRowViewModel } from '../models/admin-hotels.model';

function toRow(row: AdminHotelRow, locale: string): AdminHotelRowViewModel {
  // A route of two segments is one command that the router splits itself (fe-routing).
  const hotelLink = [buildRouteUrl(AppRoute.AdminHotels), row.id];
  return {
    id: row.id,
    name: row.name,
    place: `${row.city}, ${row.country}`,
    starsText: `${row.stars} ${findPluralNoun(STAR_WORDS, row.stars, locale)}`,
    roomsText: `${row.roomsCount} ${findPluralNoun(ROOM_WORDS, row.roomsCount, locale)}`,
    photo: row.photo ?? null,
    editLink: hotelLink,
    roomsLink: [...hotelLink, AdminHotelSegment.Rooms],
  };
}

/** A page of the API's hotel rows as the list shows it (FE-DATA-03): the facts in words, the links, the count of pages. */
export function toAdminHotelList(page: AdminHotelPage, locale: string): AdminHotelListViewModel {
  return {
    items: page.items.map(row => toRow(row, locale)),
    total: page.total,
    pageCount: Math.ceil(page.total / Math.max(1, page.size)),
  };
}
