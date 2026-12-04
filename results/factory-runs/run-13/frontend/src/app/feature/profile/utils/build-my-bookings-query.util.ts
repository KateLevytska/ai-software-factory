import type { Params } from '@angular/router';
import { BookingTab } from '@shared/api/generated/api-models';
import { FIRST_PAGE } from '../my-bookings.config';
import { MyBookingsQueryParam } from '../models/my-bookings-query-param.enum';
import type { MyBookingsParams } from '../models/my-bookings.model';

/** The section's address as a query: what is the default (the first tab, the first page, no booking open) is left out, so the plain address stays plain. */
export function buildMyBookingsQuery(ask: MyBookingsParams): Params {
  const query: Params = {};
  if (ask.tab !== BookingTab.Upcoming) query[MyBookingsQueryParam.Tab] = ask.tab;
  if (ask.page !== FIRST_PAGE) query[MyBookingsQueryParam.Page] = String(ask.page);
  if (ask.bookingId !== null) query[MyBookingsQueryParam.BookingId] = ask.bookingId;
  return query;
}
