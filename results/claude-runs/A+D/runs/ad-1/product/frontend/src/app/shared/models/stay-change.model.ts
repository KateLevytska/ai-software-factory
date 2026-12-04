import { StayRange } from './stay-range.model';

/** The values of a booking's change form, in the order its steps open (BKG-LC-002). */
export interface StayChangeModel {
  city: string;
  stay: StayRange | null;
  guests: number;
  hotelId: string;
  roomId: string;
}

/** What the form asks the server for its next step's choices; undefined until the stay is chosen. */
export interface StayChangeQuery {
  readonly city: string;
  readonly hotelId: string;
  readonly checkIn: string;
  readonly checkOut: string;
  readonly guests: number;
}

/** A choice of a select: its words and its value. */
export interface ChoiceOption {
  readonly label: string;
  readonly value: string;
}
