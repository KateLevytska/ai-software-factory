import type { ServerRefusal } from '@shared/validators/validate-server-refusal.validator';
import type { RoomFormField } from './room-form-field.enum';

/** What the room's form holds; a closed choice is `null` until the person picks one, a number until it is typed (DEF-FORM-01). */
export interface RoomFormModel {
  readonly name: string;
  readonly category: string | null;
  readonly roomsCount: number | null;
  /** The most guests the room takes (BKG-INV-002). */
  readonly capacity: number | null;
  /** m². */
  readonly area: number | null;
  readonly pricePerNight: number | null;
  readonly description: string;
  features: string[];
}

/** A new room's form: empty, nothing chosen. */
export const EMPTY_ROOM_FORM: RoomFormModel = {
  name: '',
  category: null,
  roomsCount: null,
  capacity: null,
  area: null,
  pricePerNight: null,
  description: '',
  features: [],
};

/** The fields the server refused, each with the value that was sent and the app's own words (FE-ERR-03). */
export type RoomFormRefusals = Partial<Record<RoomFormField, ServerRefusal>>;
