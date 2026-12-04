import { BookingTab } from '@shared/api/generated/api-models';
import { FIRST_PAGE } from '../my-bookings.config';
import type { MyBookingsParams } from '../models/my-bookings.model';

/** What the address says, as the section asks it: a tab or a page that makes no sense falls back to the first. */
export function readMyBookingsParams(raw: {
  tab?: string;
  page?: string;
  bookingId?: string;
}): MyBookingsParams {
  const tab = Object.values(BookingTab).find(known => known === raw.tab) ?? BookingTab.Upcoming;
  const page = Number(raw.page);
  return {
    tab,
    page: Number.isInteger(page) && page > FIRST_PAGE ? page : FIRST_PAGE,
    bookingId: raw.bookingId ? raw.bookingId : null,
  };
}
