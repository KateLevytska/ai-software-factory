import { Type, type Static } from '@sinclair/typebox';
import { STAY_FIELDS } from '../../core/stay-schema.ts';

export const RoomOffer = Type.Object(
  {
    roomId: Type.String(),
    roomType: Type.String(),
    capacity: Type.Integer({ minimum: 1 }),
    pricePerNight: Type.Number(),
    currency: Type.String({ minLength: 3, maxLength: 3 }),
  },
  { additionalProperties: false }
);
export type RoomOffer = Static<typeof RoomOffer>;

export const RoomOfferList = Type.Array(RoomOffer);

export const RoomOfferQuery = Type.Object(STAY_FIELDS);
export type RoomOfferQuery = Static<typeof RoomOfferQuery>;

export const RoomRequest = Type.Object(
  {
    roomType: Type.String({ minLength: 1 }),
    capacity: Type.Integer({ minimum: 1, maximum: 10 }),
    pricePerNight: Type.String({ pattern: '^[0-9]+(\\.[0-9]{1,2})?$' }),
  },
  { additionalProperties: false }
);
export type RoomRequest = Static<typeof RoomRequest>;

/** What a test made and deletes for good after it (QA-DATA-07); unknown ids are ignored. */
export const CleanupRequest = Type.Object(
  { rooms: Type.Optional(Type.Array(Type.String({ format: 'uuid' }))) },
  { additionalProperties: false }
);
export type CleanupRequest = Static<typeof CleanupRequest>;

/** How many rows of each kind a cleanup or a sweep deleted. */
export const CleanupResult = Type.Object(
  { rooms: Type.Integer({ minimum: 0 }), bookings: Type.Integer({ minimum: 0 }) },
  { additionalProperties: false }
);
export type CleanupResult = Static<typeof CleanupResult>;
