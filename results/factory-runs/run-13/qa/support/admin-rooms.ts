import type { APIRequestContext } from '@playwright/test';
import type { Made } from './accounts.ts';
import { buildRoomSave, RoomCategory } from './hotels.ts';
import { PRODUCT_CONFIG } from './product.ts';

/** The facts a test types into the room's form; a missing one is left empty. */
export interface RoomFields {
  name?: string;
  category?: RoomCategory;
  roomsCount?: number;
  capacity?: number;
  area?: number;
  pricePerNight?: number;
  description?: string;
  features?: string[];
}

const VALID_AREA_M2 = 25;
const VALID_PRICE = 2200;
const VALID_CAPACITY = 2;

/** Every fact of a valid new room, with the name a test of its own needs; `overrides` change one part. */
export function buildRoomFields(overrides: RoomFields = {}): Required<RoomFields> {
  const sample = buildRoomSave();
  return {
    name: sample.name,
    category: RoomCategory.Double,
    roomsCount: 1,
    capacity: VALID_CAPACITY,
    area: VALID_AREA_M2,
    pricePerNight: VALID_PRICE,
    description: sample.description,
    features: ['wifi', 'breakfast'],
    ...overrides,
  };
}

/** The facts without one, as a person who forgot that field leaves them. */
export function buildFieldsWithout(
  fields: Required<RoomFields>,
  key: keyof RoomFields
): RoomFields {
  const rest: RoomFields = { ...fields };
  delete rest[key];
  return rest;
}

/** The longest short description a room has (`domain.resources.unitDescriptionMaxLength`). */
export const ROOM_DESCRIPTION_MAX = PRODUCT_CONFIG.domain.resources.unitDescriptionMaxLength;

/** The method of a request that adds a room. */
export const CREATE_METHOD = 'POST';

/** A point of the page no control lies on: a click there is a click outside an open panel or dialog. */
export const OUTSIDE_CLICK_PX = 2;

/** What a test needs to put a user into the browser. */
export interface BrowserVisit {
  api: APIRequestContext;
  made: Made;
}
