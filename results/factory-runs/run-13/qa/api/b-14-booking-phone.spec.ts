import {
  buildBookingBody,
  DEFAULT_NIGHTS,
  buildHotelStay,
  createBooking,
  readBookingBody,
  sendBookingCreate,
  type BookingBody,
} from '../support/bookings.ts';
import { test } from '../support/fixtures/bookings.ts';
import { buildPhone } from '../support/free-rooms.ts';
import { expect } from '../support/fixtures.ts';
import { HttpStatus, listProblemFields, readProblem } from '../support/http.ts';
import { createSignedInCustomer, INVALID_PHONES, readProfile } from '../support/profile.ts';
import { RuleId } from '../support/rule-id.ts';
import type { APIRequestContext } from '@playwright/test';

/**
 * The witness that a refused booking stored nothing: the same stay, now with a new phone, is
 * accepted (no conflict) and the phone is the one saved in the account.
 */
async function expectAcceptedWithNewPhone(
  api: APIRequestContext,
  accessToken: string,
  body: BookingBody
): Promise<void> {
  const phone = buildPhone();
  const retried = await sendBookingCreate(api, accessToken, { ...body, phone });
  expect(retried.status(), await retried.text()).toBe(HttpStatus.Created);
  expect((await readProfile(api, accessToken)).phone).toBe(phone);
}

test('B-14 AC-3: without a phone in the account and in the request the answer is 422 at phone and no booking is made', async ({
  api,
  made,
  stayRoom,
}) => {
  const customer = await createSignedInCustomer(api, made);
  const body = buildBookingBody(
    stayRoom.room.id,
    buildHotelStay(stayRoom.hotel, 30, DEFAULT_NIGHTS)
  );

  const refused = await sendBookingCreate(api, customer.accessToken, body);

  expect(refused.status()).toBe(HttpStatus.Unprocessable);
  expect(listProblemFields(await readProblem(refused))).toContain('phone');
  await expectAcceptedWithNewPhone(api, customer.accessToken, body);
});

test('B-14 AC-3: a phone of the request is saved in the account, shown at GET /me, together with the booking', async ({
  api,
  made,
  stayRoom,
}) => {
  const customer = await createSignedInCustomer(api, made);
  expect((await readProfile(api, customer.accessToken)).phone).toBeNull();
  const phone = buildPhone();

  const response = await sendBookingCreate(
    api,
    customer.accessToken,
    buildBookingBody(stayRoom.room.id, buildHotelStay(stayRoom.hotel, 30, DEFAULT_NIGHTS), {
      phone,
    })
  );

  expect(response.status(), await response.text()).toBe(HttpStatus.Created);
  expect((await readBookingBody(response)).status).toBe('REQUESTED');
  expect((await readProfile(api, customer.accessToken)).phone).toBe(phone);
});

for (const row of INVALID_PHONES) {
  test(`B-14 AC-3: ${row.name} is 422 at phone, nothing is booked or saved`, async ({
    api,
    made,
    stayRoom,
  }) => {
    const customer = await createSignedInCustomer(api, made);
    const body = buildBookingBody(
      stayRoom.room.id,
      buildHotelStay(stayRoom.hotel, 30, DEFAULT_NIGHTS),
      {
        phone: row.phone,
      }
    );

    const refused = await sendBookingCreate(api, customer.accessToken, body);

    expect(refused.status()).toBe(HttpStatus.Unprocessable);
    expect(listProblemFields(await readProblem(refused))).toContain('phone');
    expect((await readProfile(api, customer.accessToken)).phone).toBeNull();
    await expectAcceptedWithNewPhone(api, customer.accessToken, body);
  });
}

test('B-14 AC-3: a customer with a phone in the account books without sending one', async ({
  api,
  customer,
  stayRoom,
}) => {
  const response = await sendBookingCreate(
    api,
    customer.accessToken,
    buildBookingBody(stayRoom.room.id, buildHotelStay(stayRoom.hotel, 30, DEFAULT_NIGHTS))
  );

  expect(response.status(), await response.text()).toBe(HttpStatus.Created);
  expect((await readBookingBody(response)).status).toBe('REQUESTED');
  expect((await readProfile(api, customer.accessToken)).phone).toBe(customer.phone);
});

test('B-14 AC-3: a refused booking leaves the phone of the request unsaved @BKG-INV-001', async ({
  api,
  made,
  customer,
  stayRoom,
}) => {
  const stay = buildHotelStay(stayRoom.hotel, 30, DEFAULT_NIGHTS);
  await createBooking(api, customer.accessToken, buildBookingBody(stayRoom.room.id, stay));
  const other = await createSignedInCustomer(api, made);

  const refused = await sendBookingCreate(
    api,
    other.accessToken,
    buildBookingBody(stayRoom.room.id, stay, { phone: buildPhone() })
  );

  expect(refused.status()).toBe(HttpStatus.Conflict);
  expect((await readProblem(refused)).rule).toBe(RuleId.BkgInv001);
  expect((await readProfile(api, other.accessToken)).phone).toBeNull();
});
