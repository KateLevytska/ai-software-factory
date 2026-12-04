import type { DeskBookingCreate } from '@shared/api/generated/api-models';
import type { StayRange } from '@shared/models/stay-range.model';

/** The stay and the guests the last request sent, to tell a refusal for the values the form still holds from an old one; nothing before any request. */
export function buildAppliedSearch(sent: DeskBookingCreate | null): {
  readonly stay: StayRange | null;
  readonly guests: number;
} {
  return sent
    ? { stay: { checkIn: sent.checkIn, checkOut: sent.checkOut }, guests: sent.guests }
    : { stay: null, guests: 0 };
}
