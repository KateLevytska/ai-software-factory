import { AccountRole } from '../support/accounts.ts';
import {
  buildChangeBody,
  buildStayQuery,
  expectBookingUntouched,
  MOVED_FROM_TODAY,
  sendAvailableHotels,
  sendAvailableRooms,
  sendBookingCancel,
  sendBookingChange,
} from '../support/booking-change.ts';
import { buildBookingBody, buildHotelStay, createCustomerWithPhone } from '../support/bookings.ts';
import { expect } from '../support/fixtures.ts';
import { BOOKING_NIGHTS, test, type CityBooking } from '../support/fixtures/booking-change.ts';
import type { Caller } from '../support/hotels.ts';
import { HttpStatus, readProblem } from '../support/http.ts';
import { createSignedInUser, NO_SESSION_ROWS } from '../support/profile.ts';

test.describe.configure({ timeout: 30_000 });

/** The four operations of the booking's own id, each sent as the caller with the booking of the fixture. */
const ACCESS_OPERATIONS = [
  {
    name: 'PUT /bookings/{id}',
    send: async (caller: Caller, target: CityBooking) =>
      sendBookingChange(
        caller,
        target.booking.id,
        buildChangeBody(
          buildBookingBody(
            target.home.room.id,
            buildHotelStay(target.home.hotel, MOVED_FROM_TODAY, BOOKING_NIGHTS)
          )
        )
      ),
  },
  {
    name: 'POST /bookings/{id}/cancel',
    send: async (caller: Caller, target: CityBooking) =>
      sendBookingCancel(caller, target.booking.id),
  },
  {
    name: 'GET /bookings/{id}/available-hotels',
    send: async (caller: Caller, target: CityBooking) =>
      sendAvailableHotels(caller, target.booking.id, {
        city: target.city,
        ...buildStayQuery(buildHotelStay(target.home.hotel, MOVED_FROM_TODAY, BOOKING_NIGHTS), 1),
      }),
  },
  {
    name: 'GET /bookings/{id}/available-rooms',
    send: async (caller: Caller, target: CityBooking) =>
      sendAvailableRooms(caller, target.booking.id, {
        hotelId: target.home.hotel.id,
        ...buildStayQuery(buildHotelStay(target.home.hotel, MOVED_FROM_TODAY, BOOKING_NIGHTS), 1),
      }),
  },
];

const CHANGE_STAFF_ROLES = [AccountRole.Receptionist, AccountRole.Admin];

for (const operation of ACCESS_OPERATIONS) {
  test(`B-16 AC-6: ${operation.name} on another customer’s booking is 404 and the booking is unchanged @BKG-AUTH-001`, async ({
    api,
    made,
    customer,
    cityBooking,
  }) => {
    const stranger = await createCustomerWithPhone(api, made);

    const response = await operation.send({ api, token: stranger.accessToken }, cityBooking);

    expect(response.status()).toBe(HttpStatus.NotFound);
    expect((await readProblem(response)).status).toBe(HttpStatus.NotFound);
    await expectBookingUntouched(api, customer.accessToken, cityBooking.booking);
  });

  for (const row of NO_SESSION_ROWS) {
    test(`B-16 AC-6: ${operation.name} with ${row.name} is 401 and the booking is unchanged @BKG-AUTH-001`, async ({
      api,
      made,
      customer,
      cityBooking,
    }) => {
      const token = await row.buildToken(api, made);

      const response = await operation.send({ api, token }, cityBooking);

      expect(response.status()).toBe(HttpStatus.Unauthorized);
      expect((await readProblem(response)).status).toBe(HttpStatus.Unauthorized);
      await expectBookingUntouched(api, customer.accessToken, cityBooking.booking);
    });
  }

  for (const role of CHANGE_STAFF_ROLES) {
    test(`B-16 AC-6: ${operation.name} as a ${role} is 403 and the booking is unchanged @BKG-AUTH-001`, async ({
      api,
      made,
      customer,
      cityBooking,
    }) => {
      const staff = await createSignedInUser(api, made, role);

      const response = await operation.send({ api, token: staff.token }, cityBooking);

      expect(response.status()).toBe(HttpStatus.Forbidden);
      expect((await readProblem(response)).status).toBe(HttpStatus.Forbidden);
      await expectBookingUntouched(api, customer.accessToken, cityBooking.booking);
    });
  }
}
