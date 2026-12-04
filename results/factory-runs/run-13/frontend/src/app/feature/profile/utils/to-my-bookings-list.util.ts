import type { BookingPage } from '@shared/api/generated/api-models';
import type { MyBookingsListViewModel } from '../models/my-bookings.model';
import { toMyBookingCard } from './to-my-booking-card.util';

/** A page of the API's bookings as the list shows it, in the API's order, with the count of its pages. */
export function toMyBookingsList(page: BookingPage, locale: string): MyBookingsListViewModel {
  return {
    items: page.items.map(booking => toMyBookingCard(booking, locale)),
    total: page.total,
    pageCount: Math.ceil(page.total / Math.max(1, page.size)),
  };
}
