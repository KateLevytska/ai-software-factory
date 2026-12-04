import type { StayRange } from '@shared/models/stay-range.model';

/** What each step's choices ask of the API: the steps before it. */
export interface HotelChoicesParams {
  readonly city: string;
  readonly stay: StayRange;
  readonly guests: number;
}

export interface RoomChoicesParams {
  readonly hotelId: string;
  readonly stay: StayRange;
  readonly guests: number;
}
