import {
  buildBookingBody,
  buildHotelStay,
  createBookableRoom,
  createBooking,
  type BookableRoom,
  type BookingView,
} from '../bookings.ts';
import { buildHotelPrefix, buildLetterToken, type Caller } from '../hotels.ts';
import { test as base } from './bookings.ts';

/** How many days ahead the booking of a test starts: far from the edge of the change window and of today. */
export const BOOKING_FROM_TODAY = 30;
export const BOOKING_NIGHTS = 3;

/** A city of its own with a booking in its home hotel: what the lists of the change form are read against. */
export interface CityBooking {
  city: string;
  prefix: string;
  home: BookableRoom;
  booking: BookingView;
}

/**
 * `owner`: the customer as the caller of the change operations; `booking`: a REQUESTED booking of
 * the customer in the `stayRoom` (one guest, `BOOKING_NIGHTS` nights from `BOOKING_FROM_TODAY` days
 * ahead), made as the customer makes it; `cityBooking`: the same kind of booking in a hotel of a
 * city no other hotel is in, so a list of the city's hotels holds only the hotels a test adds;
 * `createZonedBooking`: makes the same kind of booking in a hotel of the zone it is given.
 */
export const test = base.extend<{
  owner: Caller;
  booking: BookingView;
  cityBooking: CityBooking;
  createZonedBooking: (timeZone: string) => Promise<{ home: BookableRoom; booking: BookingView }>;
}>({
  owner: async ({ api, customer }, use) => {
    await use({ api, token: customer.accessToken });
  },
  booking: async ({ api, customer, stayRoom }, use) => {
    await use(
      await createBooking(
        api,
        customer.accessToken,
        buildBookingBody(
          stayRoom.room.id,
          buildHotelStay(stayRoom.hotel, BOOKING_FROM_TODAY, BOOKING_NIGHTS)
        )
      )
    );
  },
  cityBooking: async ({ api, admin, made, customer }, use) => {
    const city = buildLetterToken();
    const prefix = buildHotelPrefix();
    const home = await createBookableRoom(admin, made, {
      hotel: { city, name: `${prefix} C` },
    });
    const booking = await createBooking(
      api,
      customer.accessToken,
      buildBookingBody(home.room.id, buildHotelStay(home.hotel, BOOKING_FROM_TODAY, BOOKING_NIGHTS))
    );
    await use({ city, prefix, home, booking });
  },
  createZonedBooking: async ({ api, admin, made, customer }, use) => {
    await use(async timeZone => {
      const home = await createBookableRoom(admin, made, { hotel: { timeZone } });
      const booking = await createBooking(
        api,
        customer.accessToken,
        buildBookingBody(
          home.room.id,
          buildHotelStay(home.hotel, BOOKING_FROM_TODAY, BOOKING_NIGHTS)
        )
      );
      return { home, booking };
    });
  },
});
