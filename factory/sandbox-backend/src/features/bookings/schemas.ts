import { Type, type Static } from '@sinclair/typebox';
import { BookingStatus } from '../../core/db-schema.ts';
import { STAY_FIELDS } from '../../core/stay-schema.ts';

export const BookingRequest = Type.Object(
  {
    roomId: Type.String(),
    ...STAY_FIELDS,
  },
  { additionalProperties: false }
);
export type BookingRequest = Static<typeof BookingRequest>;

export const Booking = Type.Object(
  {
    id: Type.String(),
    roomId: Type.String(),
    ...STAY_FIELDS,
    status: Type.Enum(BookingStatus),
    total: Type.String(),
    currency: Type.String(),
  },
  { additionalProperties: false }
);
export type Booking = Static<typeof Booking>;
