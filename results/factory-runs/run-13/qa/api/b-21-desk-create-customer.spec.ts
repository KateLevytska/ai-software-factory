import { AccountRole } from '../support/accounts.ts';
import { BookingTab, expectBookingsOfTab } from '../support/booking-list.ts';
import { DEFAULT_NIGHTS } from '../support/bookings.ts';
import {
  buildDeskCreateBody,
  buildDeskStay,
  sendDeskCreate,
  sendGuestBooking,
} from '../support/desk-create.ts';
import { expectDeskBooking } from '../support/desk.ts';
import { expect } from '../support/fixtures.ts';
import { test } from '../support/fixtures/desk.ts';
import { buildLetterToken } from '../support/hotels.ts';
import { HttpStatus } from '../support/http.ts';
import { createSignedInUser, readProfile } from '../support/profile.ts';

const GUESTS = 2;

test('B-21 AC-1: a booking for a customer by e-mail is 201, CONFIRMED, of the stay asked @BKG-DESK-001 @BKG-LC-001', async ({
  api,
  made,
  frontDesk,
}) => {
  const customer = await createSignedInUser(api, made, AccountRole.Customer);
  const stay = buildDeskStay(frontDesk);

  const response = await sendGuestBooking(api, frontDesk, {
    stay,
    email: customer.user.email,
    guests: GUESTS,
  });

  expect(response.status(), await response.text()).toBe(HttpStatus.Created);
  expect(await response.json()).toMatchObject({
    status: 'CONFIRMED',
    ...stay,
    nights: DEFAULT_NIGHTS,
    guests: GUESTS,
    hotel: { id: frontDesk.hotel.id },
    room: { id: frontDesk.room.id },
  });
});

test('B-21 AC-1: the desk reads the booking as a customer’s, with the customer’s names @BKG-AUTH-001', async ({
  api,
  made,
  frontDesk,
}) => {
  const names = { firstName: 'Qa', lastName: buildLetterToken() };
  const customer = await createSignedInUser(api, made, { role: AccountRole.Customer, ...names });
  const created = await sendGuestBooking(api, frontDesk, {
    stay: buildDeskStay(frontDesk),
    email: customer.user.email,
  });
  expect(created.status(), await created.text()).toBe(HttpStatus.Created);
  const { id } = (await created.json()) as { id: string };

  const read = await expectDeskBooking(api, frontDesk.token, id);

  expect(read.guest).toMatchObject({ kind: 'CUSTOMER', ...names });
  expect(read.status).toBe('CONFIRMED');
});

test('B-21 AC-1: the customer sees exactly that one CONFIRMED booking in GET /bookings @BKG-AUTH-001', async ({
  api,
  made,
  frontDesk,
}) => {
  const customer = await createSignedInUser(api, made, AccountRole.Customer);
  const stay = buildDeskStay(frontDesk);
  const created = await sendGuestBooking(api, frontDesk, { stay, email: customer.user.email });
  expect(created.status(), await created.text()).toBe(HttpStatus.Created);
  const { id } = (await created.json()) as { id: string };

  const upcoming = await expectBookingsOfTab(api, customer.token, BookingTab.Upcoming);

  expect(upcoming.map(booking => booking.id)).toEqual([id]);
  expect(upcoming[0]).toMatchObject({
    status: 'CONFIRMED',
    ...stay,
    room: { id: frontDesk.room.id },
  });
});

test('B-21 AC-1: a customer with no phone in the account is booked all the same', async ({
  api,
  made,
  frontDesk,
}) => {
  const customer = await createSignedInUser(api, made, AccountRole.Customer);
  expect((await readProfile(api, customer.token)).phone).toBeNull();

  const response = await sendDeskCreate(
    api,
    frontDesk.token,
    buildDeskCreateBody(frontDesk.room.id, buildDeskStay(frontDesk), {
      email: customer.user.email,
    })
  );

  expect(response.status(), await response.text()).toBe(HttpStatus.Created);
  expect(((await response.json()) as { status: string }).status).toBe('CONFIRMED');
  expect((await readProfile(api, customer.token)).phone).toBeNull();
});
