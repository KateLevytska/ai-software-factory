import type { StayRange } from '@shared/models/stay-range.model';
import type { NewBookingRoomParams } from '../models/new-booking.model';

/** What decides whether the free rooms are asked: the hotel, the stay and the guests, and whether the stay and the guests are valid. */
export interface FreeRoomParamsFacts {
  readonly hotelId: string | null;
  readonly stay: StayRange | null;
  readonly guests: number;
  readonly valid: boolean;
}

/** The free rooms are asked only once the hotel is known and the stay and the guests pass their rules (BKG-INV-002, BKG-INV-003): an invalid search sends nothing. */
export function buildFreeRoomParams(facts: FreeRoomParamsFacts): NewBookingRoomParams | undefined {
  const { hotelId, stay, guests, valid } = facts;
  return hotelId !== null && stay !== null && valid ? { hotelId, stay, guests } : undefined;
}
