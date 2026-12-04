import { ISO_DATE_PATTERN } from '@shared/config/format-patterns.config';
import { readQueryText } from '@shared/utils/read-query-text.util';
import { listKnownStatuses } from './list-known-statuses.util';
import { EMPTY_DESK_CRITERIA } from '../models/desk-defaults.constants';
import type { DeskCriteria, RawDeskQuery } from '../models/desk.model';
import { ReceptionQueryParam } from '../models/reception-query-param.enum';

const toList = (value: string | readonly string[] | undefined): readonly string[] =>
  typeof value === 'string' ? [value] : (value ?? []);

/**
 * What the page's URL asks (UC-15): the same address always reads as the same list. A value that
 * means nothing — a stranger's state, a day written wrongly, one date without the other, a check-out not after the check-in — is left
 * out, so an address typed by hand never breaks the page.
 */
export function readDeskCriteria(raw: RawDeskQuery): DeskCriteria {
  const from = readQueryText(raw, ReceptionQueryParam.From);
  const to = readQueryText(raw, ReceptionQueryParam.To);
  const hasStay =
    from !== null &&
    to !== null &&
    [from, to].every(day => ISO_DATE_PATTERN.test(day)) &&
    to > from;
  const page = Number(readQueryText(raw, ReceptionQueryParam.Page));
  return {
    stay: hasStay ? { checkIn: from, checkOut: to } : EMPTY_DESK_CRITERIA.stay,
    hotelId: readQueryText(raw, ReceptionQueryParam.HotelId),
    roomId: readQueryText(raw, ReceptionQueryParam.RoomId),
    statuses: listKnownStatuses(toList(raw[ReceptionQueryParam.Status])),
    guest: readQueryText(raw, ReceptionQueryParam.Guest) ?? EMPTY_DESK_CRITERIA.guest,
    page: Number.isInteger(page) && page >= 1 ? page : EMPTY_DESK_CRITERIA.page,
    bookingId: readQueryText(raw, ReceptionQueryParam.BookingId),
  };
}
