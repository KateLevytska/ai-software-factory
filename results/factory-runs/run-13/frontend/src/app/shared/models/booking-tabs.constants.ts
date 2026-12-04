import { BookingTab } from '../api/generated/api-models';
import type { TabItem } from './tab-item.model';

/** The tabs of a customer's bookings in order, as the API names them (BookingTab) and the product words them. */
export const BOOKING_TABS: readonly TabItem[] = [
  { id: BookingTab.Upcoming, label: 'Майбутні' },
  { id: BookingTab.Past, label: 'Минулі' },
  { id: BookingTab.Cancelled, label: 'Скасовані' },
];
