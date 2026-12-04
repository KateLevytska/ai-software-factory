import type { Params } from '@angular/router';
import { dropEmptyParams } from '@shared/utils/drop-empty-params.util';
import { EMPTY_DESK_CRITERIA } from '../models/desk-defaults.constants';
import type { DeskCriteria } from '../models/desk.model';
import { ReceptionQueryParam } from '../models/reception-query-param.enum';

/**
 * The page's URL for a filter: only what differs from the desk that asks nothing, so the address
 * stays short and the same filter is always the same address. The page is counted from 1.
 */
export function buildDeskQuery(criteria: DeskCriteria): Params {
  const query: Params = {
    [ReceptionQueryParam.From]: criteria.stay?.checkIn,
    [ReceptionQueryParam.To]: criteria.stay?.checkOut,
    [ReceptionQueryParam.HotelId]: criteria.hotelId,
    [ReceptionQueryParam.RoomId]: criteria.roomId,
    [ReceptionQueryParam.Status]: criteria.statuses.length > 0 ? [...criteria.statuses] : null,
    [ReceptionQueryParam.Guest]: criteria.guest === '' ? null : criteria.guest,
    [ReceptionQueryParam.Page]: criteria.page === EMPTY_DESK_CRITERIA.page ? null : criteria.page,
    [ReceptionQueryParam.BookingId]: criteria.bookingId,
  };
  return dropEmptyParams(query);
}
