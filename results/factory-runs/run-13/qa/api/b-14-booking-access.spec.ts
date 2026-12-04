import { AccountRole } from '../support/accounts.ts';
import {
  buildBookingBody,
  DEFAULT_NIGHTS,
  buildHotelStay,
  createBooking,
  sendBookingCreate,
  sendBookingRead,
} from '../support/bookings.ts';
import { test } from '../support/fixtures/bookings.ts';
import { HttpStatus, readProblem } from '../support/http.ts';
import { NO_SESSION_ROWS, createSignedInUser } from '../support/profile.ts';
import { expect } from '../support/fixtures.ts';

const STAFF_ROLES = [AccountRole.Receptionist, AccountRole.Admin];

for (const row of NO_SESSION_ROWS) {
  test(`B-14 AC-6: POST /bookings with ${row.name} is 401 and books nothing @BKG-AUTH-001`, async ({
    api,
    made,
    customer,
    stayRoom,
  }) => {
    const body = buildBookingBody(
      stayRoom.room.id,
      buildHotelStay(stayRoom.hotel, 30, DEFAULT_NIGHTS)
    );

    const refused = await sendBookingCreate(api, await row.buildToken(api, made), body);

    expect(refused.status()).toBe(HttpStatus.Unauthorized);
    expect((await readProblem(refused)).status).toBe(HttpStatus.Unauthorized);
    // The stay is still free: the customer's booking of the same stay is accepted.
    const accepted = await sendBookingCreate(api, customer.accessToken, body);
    expect(accepted.status(), await accepted.text()).toBe(HttpStatus.Created);
  });

  test(`B-14 AC-6: GET /bookings/{id} with ${row.name} is 401 @BKG-AUTH-001`, async ({
    api,
    made,
    customer,
    stayRoom,
  }) => {
    const created = await createBooking(
      api,
      customer.accessToken,
      buildBookingBody(stayRoom.room.id, buildHotelStay(stayRoom.hotel, 30, DEFAULT_NIGHTS))
    );

    const response = await sendBookingRead(api, await row.buildToken(api, made), created.id);

    expect(response.status()).toBe(HttpStatus.Unauthorized);
    expect((await readProblem(response)).status).toBe(HttpStatus.Unauthorized);
  });
}

for (const role of STAFF_ROLES) {
  test(`B-14 AC-6: a ${role} gets 403 on POST /bookings and books nothing @BKG-AUTH-001`, async ({
    api,
    made,
    customer,
    stayRoom,
  }) => {
    const staff = await createSignedInUser(api, made, role);
    const body = buildBookingBody(
      stayRoom.room.id,
      buildHotelStay(stayRoom.hotel, 30, DEFAULT_NIGHTS)
    );

    const refused = await sendBookingCreate(api, staff.token, body);

    expect(refused.status()).toBe(HttpStatus.Forbidden);
    expect((await readProblem(refused)).status).toBe(HttpStatus.Forbidden);
    // The stay is still free: the customer's booking of the same stay is accepted.
    const accepted = await sendBookingCreate(api, customer.accessToken, body);
    expect(accepted.status(), await accepted.text()).toBe(HttpStatus.Created);
  });

  test(`B-14 AC-6: a ${role} gets 403 on GET /bookings/{id} @BKG-AUTH-001`, async ({
    api,
    made,
    customer,
    stayRoom,
  }) => {
    const created = await createBooking(
      api,
      customer.accessToken,
      buildBookingBody(stayRoom.room.id, buildHotelStay(stayRoom.hotel, 30, DEFAULT_NIGHTS))
    );
    const staff = await createSignedInUser(api, made, role);

    const response = await sendBookingRead(api, staff.token, created.id);

    expect(response.status()).toBe(HttpStatus.Forbidden);
    expect((await readProblem(response)).status).toBe(HttpStatus.Forbidden);
  });
}
