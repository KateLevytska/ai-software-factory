// What a search of free rooms answers, as two features give it: a hotel's page (BKG-RES-001) and the
// customer's change of a booking (BKG-LC-002) offer the same rooms and the same hotels.
import { Type, type Static } from '@sinclair/typebox';
import { Money } from './money.ts';
import { PageFields, PageOf } from './page.ts';
import { Photo } from './photo-schema.ts';
import { RoomCategory } from './room-category.ts';
import { GuestsField, StayDateField } from './stay.ts';

/** The contract's RoomOffer: a room free for the stay, with its price per night and for the stay. */
export const RoomOffer = Type.Object({
  id: Type.String(),
  name: Type.String(),
  category: Type.Enum(RoomCategory),
  description: Type.String(),
  roomsCount: Type.Integer(),
  capacity: Type.Integer(),
  area: Type.Number({ description: 'm²' }),
  features: Type.Array(Type.String()),
  photos: Type.Array(Photo),
  pricePerNight: Money,
  nights: Type.Integer(),
  total: Money,
});
export type RoomOffer = Static<typeof RoomOffer>;

export const RoomOfferPage = PageOf(RoomOffer);
export type RoomOfferPage = Static<typeof RoomOfferPage>;

/** The contract's HotelOption: a hotel of a city with a room free for the stay. */
export const HotelOption = Type.Object({
  id: Type.String(),
  name: Type.String(),
  city: Type.String(),
  timeZone: Type.String(),
});
export type HotelOption = Static<typeof HotelOption>;

export const HotelOptionPage = PageOf(HotelOption);
export type HotelOptionPage = Static<typeof HotelOptionPage>;

/** The stay and the party of a search (the contract's CheckIn, CheckOut, Guests) and the page of its answer. */
export const StaySearchFields = {
  checkIn: StayDateField,
  checkOut: StayDateField,
  guests: GuestsField,
  ...PageFields,
};
