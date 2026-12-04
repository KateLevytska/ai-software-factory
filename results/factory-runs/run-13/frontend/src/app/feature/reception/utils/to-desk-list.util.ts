import type { DeskBookingPage } from '@shared/api/generated/api-models';
import type { DeskListViewModel } from '../models/desk.model';
import { toDeskCard } from './to-desk-card.util';

/** A page of the API's bookings as the list shows it, with the count of its pages. */
export function toDeskList(page: DeskBookingPage, locale: string): DeskListViewModel {
  return {
    items: page.items.map(booking => toDeskCard(booking, locale)),
    total: page.total,
    pageCount: Math.ceil(page.total / Math.max(1, page.size)),
  };
}
