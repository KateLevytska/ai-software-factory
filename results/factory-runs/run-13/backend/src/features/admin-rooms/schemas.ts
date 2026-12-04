import { Type, type Static } from '@sinclair/typebox';
import { ShortTextField } from '../../core/formats.ts';
import { IdText } from '../../core/ids.ts';
import { Money, PriceField } from '../../core/money.ts';
import { PageFields, PageOf } from '../../core/page.ts';
import { Photo, PhotoIdsField } from '../../core/photo-schema.ts';
import { PRODUCT_CONFIG } from '../../core/product.config.ts';
import { RoomCategory } from '../../core/room-category.ts';

/**
 * What a number of a room's form may be (BE-ERR-02): far above any real room, far below what an
 * `integer` column (2 147 483 647) or a `double precision` one holds.
 */
const MAX_ROOMS_COUNT = 1_000;
const MAX_CAPACITY = 1_000;
const MAX_AREA = 100_000;

/** The keys of `domain.roomFeatures`: a list of the product's variables, so a closed set that is not an enum of the code. */
const RoomFeatureField = Type.Unsafe<string>({
  type: 'string',
  enum: [...PRODUCT_CONFIG.domain.roomFeatures],
});

export const HotelRoomsParams = Type.Object({ hotelId: IdText }, { additionalProperties: false });
export type HotelRoomsParams = Static<typeof HotelRoomsParams>;

export const RoomParams = Type.Object({ roomId: IdText }, { additionalProperties: false });
export type RoomParams = Static<typeof RoomParams>;

/** The contract's RoomSave: every field of the room's form; the photos are named by id. */
export const RoomSave = Type.Object(
  {
    name: ShortTextField,
    category: Type.Enum(RoomCategory),
    roomsCount: Type.Integer({ minimum: 1, maximum: MAX_ROOMS_COUNT }),
    capacity: Type.Integer({ minimum: 1, maximum: MAX_CAPACITY }),
    area: Type.Number({ exclusiveMinimum: 0, maximum: MAX_AREA, description: 'm²' }),
    features: Type.Array(RoomFeatureField, {
      uniqueItems: true,
      maxItems: PRODUCT_CONFIG.domain.roomFeatures.length,
    }),
    description: Type.String({
      maxLength: PRODUCT_CONFIG.domain.resources.unitDescriptionMaxLength,
    }),
    pricePerNight: PriceField,
    photoIds: PhotoIdsField,
  },
  { additionalProperties: false }
);
export type RoomSave = Static<typeof RoomSave>;

export const AdminRoom = Type.Object({
  id: Type.String(),
  hotelId: Type.String(),
  name: Type.String(),
  category: Type.Enum(RoomCategory),
  roomsCount: Type.Integer(),
  capacity: Type.Integer(),
  area: Type.Number(),
  features: Type.Array(Type.String()),
  description: Type.String(),
  pricePerNight: Money,
  photos: Type.Array(Photo),
});
export type AdminRoom = Static<typeof AdminRoom>;

export const RoomListQuery = Type.Object({ ...PageFields }, { additionalProperties: false });
export type RoomListQuery = Static<typeof RoomListQuery>;

export const AdminRoomPage = PageOf(AdminRoom);
