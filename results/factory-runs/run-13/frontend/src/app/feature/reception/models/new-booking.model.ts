import type { DeskBookingCreate, GuestKind } from '@shared/api/generated/api-models';
import type { SelectOption } from '@shared/models/select-option.model';
import type { StayRange } from '@shared/models/stay-range.model';
import type { NewBookingRefusalField } from './new-booking-refusal-field.enum';
import type { ServerRefusal } from '@shared/validators/validate-server-refusal.validator';

/** A hotel the receptionist serves, as the new booking offers it: its time zone says what «today» is there (BKG-INV-004). */
export interface DeskHotelOption extends SelectOption {
  readonly timeZone: string;
}

/** The fields of the dialog «Нове бронювання»: whom it is for, their data, the stay and the room chosen. */
export interface NewBookingFormModel {
  readonly kind: GuestKind;
  readonly hotelId: string | null;
  readonly firstName: string;
  readonly lastName: string;
  readonly phone: string;
  readonly email: string;
  readonly stay: StayRange | null;
  readonly guests: number;
  readonly roomId: string | null;
}

/** What the free rooms are asked for: the hotel, the stay and the guests; the API answers the rooms free in the hotel. */
export interface NewBookingRoomParams {
  readonly hotelId: string;
  readonly stay: StayRange;
  readonly guests: number;
}

/** The new booking as the dialog hands it over: the request and the name of its room, for the notice of a room taken meanwhile. */
export interface NewBookingSubmit {
  readonly request: DeskBookingCreate;
  readonly roomName: string;
}

/** What the server refused at each of those fields, for the value that was sent. */
export type NewBookingRefusals = Partial<Record<NewBookingRefusalField, ServerRefusal>>;
