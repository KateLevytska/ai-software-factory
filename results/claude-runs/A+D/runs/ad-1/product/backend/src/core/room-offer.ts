// A room free for a stay, as every search of free rooms answers it (BKG-RES-001): the hotel's page,
// a customer's change of a booking and the front desk's forms.
import { Type, type Static } from '@sinclair/typebox';
import { RoomFeature } from './hotel.ts';

export const RoomOffer = Type.Object({
  roomId: Type.String(),
  hotelId: Type.String(),
  name: Type.String(),
  category: Type.String(),
  description: Type.String(),
  rooms: Type.Integer(),
  capacity: Type.Integer(),
  areaM2: Type.Integer(),
  features: Type.Array(RoomFeature),
  photos: Type.Array(Type.String()),
  pricePerNight: Type.String(),
  nights: Type.Integer(),
  totalPrice: Type.String(),
  currency: Type.String(),
});
export type RoomOffer = Static<typeof RoomOffer>;
