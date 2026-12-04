import { AppRoute } from '@core/routing/app-route.enum';
import { buildRouteLink } from '@core/routing/build-route-link.util';
import type { AdminRoom, AdminRoomPage } from '@shared/api/generated/api-models';
import { AREA_UNIT } from '@shared/models/room-words.constants';
import { CATEGORY_TEXT } from '@shared/models/room-category-text.constants';
import { formatCount } from '@shared/utils/format-count.util';
import { formatGuests } from '@shared/utils/format-guests.util';
import { formatPrice } from '@shared/utils/format-price.util';
import { ADMIN_ROOMS_TEXT } from '../models/admin-rooms.constants';
import type { AdminRoomListViewModel, AdminRoomRowViewModel } from '../models/admin-rooms.model';

function toRow(room: AdminRoom, locale: string): AdminRoomRowViewModel {
  const price = formatPrice(room.pricePerNight.amount, room.pricePerNight.currency, locale);
  return {
    id: room.id,
    name: room.name,
    category: CATEGORY_TEXT[room.category],
    guestsText: formatGuests(room.capacity, locale),
    areaText: formatCount(room.area, AREA_UNIT, locale),
    priceText: `${price} ${ADMIN_ROOMS_TEXT.perNight}`,
    photo: room.photos[0] ?? null,
    editLink: buildRouteLink(AppRoute.AdminRoomEdit, { roomId: room.id }),
  };
}

/** A page of the API's rooms as the list shows it (FE-DATA-03): the facts in words, the price by the shared formatter, the link of each room's form. */
export function toAdminRoomList(page: AdminRoomPage, locale: string): AdminRoomListViewModel {
  return { items: page.items.map(room => toRow(room, locale)), total: page.total };
}
