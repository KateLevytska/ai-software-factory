import type { BadgeVariant } from './badge-variant.enum';

/** What a booking says of its stay on a card, whoever's card it is. */
export interface BookingSummaryViewModel {
  readonly hotelName: string;
  readonly stateText: string;
  readonly badge: BadgeVariant;
  readonly dates: string;
  readonly nights: string;
}
