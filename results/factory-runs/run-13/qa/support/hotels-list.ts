import type { Made } from './accounts.ts';
import {
  buildHotelPrefix,
  buildLetterToken,
  createOwnedHotel,
  createRoom,
  type Caller,
} from './hotels.ts';

/** A hotel of a test with its one room: what the list shows of it comes from these. */
export interface ListedHotel {
  id: string;
  name: string;
  roomId: string;
  price: number;
}

/** What differs between the hotels a list test makes. */
export interface ListedSpec {
  suffix: string;
  price: number;
  capacity: number;
  stars: number;
  amenities: string[];
  photoIds?: string[];
}

/** Five hotels of one new city: the prices, rooms, stars and amenities the list tests filter and sort by. */
export interface Catalog {
  city: string;
  alpha: ListedHotel;
  bravo: ListedHotel;
  charlie: ListedHotel;
  delta: ListedHotel;
  echo: ListedHotel;
  inOrder: ListedHotel[];
}

const SMALL_ROOM = 2;
const BIG_ROOM = 4;
const LOWEST_PRICE = 1000;
const PRICE_STEP = 1000;
const TIED_PRICE = 3000;
const LAST_PRICE = 5000;
const SAMPLE_STARS = 3;

/** The hotel most tests make: one room for two guests at the least price. */
export const SAMPLE_SPEC: ListedSpec = {
  suffix: 'A',
  price: LOWEST_PRICE,
  capacity: SMALL_ROOM,
  stars: SAMPLE_STARS,
  amenities: ['wifi'],
};

/** The five hotels in the order their names sort: alpha the cheapest, charlie and delta of one price, echo the dearest. */
const CATALOG_SPECS: ListedSpec[] = [
  {
    suffix: 'A',
    price: LOWEST_PRICE,
    capacity: SMALL_ROOM,
    stars: SAMPLE_STARS,
    amenities: ['wifi'],
  },
  {
    suffix: 'B',
    price: LOWEST_PRICE + PRICE_STEP,
    capacity: SMALL_ROOM,
    stars: 4,
    amenities: ['wifi', 'pool'],
  },
  {
    suffix: 'C',
    price: TIED_PRICE,
    capacity: BIG_ROOM,
    stars: 5,
    amenities: ['wifi', 'pool', 'spa', 'gym'],
  },
  { suffix: 'D', price: TIED_PRICE, capacity: BIG_ROOM, stars: 2, amenities: ['parking'] },
  { suffix: 'E', price: LAST_PRICE, capacity: BIG_ROOM, stars: 4, amenities: ['pool', 'spa'] },
];

/** A city no other test uses (letters only), so that a list filtered by it holds the test's own hotels. */
export function buildCityName(): string {
  return `Qa${buildLetterToken()}`;
}

/** Adds a hotel in the city with one room as the admin does; both are removed with the test's data. */
export async function createListedHotel(
  admin: Caller,
  made: Made,
  target: { city: string; name: string; spec: ListedSpec }
): Promise<ListedHotel> {
  const { spec } = target;
  const hotel = await createOwnedHotel(admin, made, {
    name: target.name,
    city: target.city,
    stars: spec.stars,
    amenities: spec.amenities,
    photoIds: spec.photoIds ?? [],
  });
  const room = await createRoom(admin, hotel.id, {
    pricePerNight: spec.price,
    capacity: spec.capacity,
  });
  return { id: hotel.id, name: hotel.name, roomId: room.id, price: spec.price };
}

/** The five hotels of a new city, made at once. */
export async function createCatalog(admin: Caller, made: Made): Promise<Catalog> {
  const city = buildCityName();
  const prefix = buildHotelPrefix();
  const inOrder = await Promise.all(
    CATALOG_SPECS.map(spec =>
      createListedHotel(admin, made, { city, name: `${prefix} ${spec.suffix}`, spec })
    )
  );
  const [alpha, bravo, charlie, delta, echo] = inOrder;
  if (!alpha || !bravo || !charlie || !delta || !echo)
    throw new Error('the catalog has five hotels');
  return { city, alpha, bravo, charlie, delta, echo, inOrder };
}

/** `count` hotels of a new city whose names sort in the order they are returned (a list longer than a page). */
export async function createCityHotels(
  admin: Caller,
  made: Made,
  count: number
): Promise<{ city: string; hotels: ListedHotel[] }> {
  const city = buildCityName();
  const prefix = buildHotelPrefix();
  const hotels = await Promise.all(
    Array.from({ length: count }, (_unused, index) =>
      createListedHotel(admin, made, {
        city,
        name: `${prefix} ${String(index).padStart(2, '0')}`,
        spec: SAMPLE_SPEC,
      })
    )
  );
  return { city, hotels };
}
