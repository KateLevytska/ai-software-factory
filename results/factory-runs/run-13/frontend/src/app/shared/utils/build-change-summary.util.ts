import { formatGuests } from '@shared/utils/format-guests.util';
import { formatShownDate } from '@shared/utils/format-shown-date.util';
import type { RoomOfferViewModel } from '@shared/models/room-offers.model';
import type { StayRange } from '@shared/models/stay-range.model';
import type { ChangeSummaryViewModel } from '@shared/models/change-summary.model';

/** What the summary is built from: the chosen offer, the stay and guests, and the locale. */
export interface ChangeSummaryChoice {
  readonly offer: RoomOfferViewModel;
  readonly stay: StayRange;
  readonly guests: number;
  readonly locale: string;
}

/** The new price and stay the summary shows once a room is chosen: the dates and guests in words, the prices of the chosen offer (UC-9). */
export function buildChangeSummary(choice: ChangeSummaryChoice): ChangeSummaryViewModel {
  const { offer, stay, guests, locale } = choice;
  return {
    checkIn: formatShownDate(stay.checkIn, locale),
    checkOut: formatShownDate(stay.checkOut, locale),
    guests: formatGuests(guests, locale),
    pricePerNight: offer.nightText,
    nights: offer.nightsText,
    priceForStay: offer.stayText,
  };
}
