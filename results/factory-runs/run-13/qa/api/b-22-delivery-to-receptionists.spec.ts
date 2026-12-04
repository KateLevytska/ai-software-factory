import type { APIRequestContext, APIResponse } from '@playwright/test';
import {
  buildChangeBody,
  sendBookingCancel,
  sendBookingChange,
} from '../support/booking-change.ts';
import {
  buildBookingBody,
  buildHotelStay,
  readBookingBody,
  sendBookingCreate,
} from '../support/bookings.ts';
import { expectDeskBooking } from '../support/desk.ts';
import { expect } from '../support/fixtures.ts';
import { test } from '../support/fixtures/notifications.ts';
import { HttpStatus } from '../support/http.ts';
import {
  bookAtHotelOf,
  expectAnnounced,
  expectNoDelivery,
  expectOneDelivery,
  waitForMails,
  NOTIFIED_FROM_TODAY,
  NOTIFIED_LATER_FROM_TODAY,
  NOTIFIED_MOVED_TO_TODAY,
  NOTIFIED_NIGHTS,
  readRecipient,
  type NotifiedDesk,
} from '../support/notifications.ts';
import { createSignedInUser, type SignedInCustomer } from '../support/profile.ts';
import { AccountRole, AccountStatus } from '../support/accounts.ts';
import { buildHotelSave, sendHotelUpdate } from '../support/hotels.ts';

interface Actors {
  api: APIRequestContext;
  customer: SignedInCustomer;
  desk: NotifiedDesk;
}

/** What a customer's request came to: its answer (the test asserts its status) and the booking it is about. */
interface CustomerDone {
  response: APIResponse;
  bookingId: string;
}

interface CustomerEvent {
  name: string;
  type: string;
  /** The status the customer's request is answered with. */
  status: HttpStatus;
  /** The e-mails about the booking after the event: one for the booking, one more for the event that follows it. */
  mails: number;
  perform: (actors: Actors) => Promise<CustomerDone>;
}

/** What a customer does with a booking, as the customer does it. */
const CUSTOMER_EVENTS: CustomerEvent[] = [
  {
    name: 'new',
    type: 'BOOKING_CREATED',
    status: HttpStatus.Created,
    mails: 1,
    perform: async ({ api, customer, desk }) => {
      const stay = buildHotelStay(desk.hotel, NOTIFIED_FROM_TODAY, NOTIFIED_NIGHTS);
      const response = await sendBookingCreate(
        api,
        customer.accessToken,
        buildBookingBody(desk.room.id, stay)
      );
      return { response, bookingId: response.ok() ? (await readBookingBody(response)).id : '' };
    },
  },
  {
    name: 'changed',
    type: 'BOOKING_CHANGED',
    status: HttpStatus.Ok,
    mails: 2,
    perform: async ({ api, customer, desk }) => {
      const booking = await bookAtHotelOf(api, { customer, desk });
      const moved = buildHotelStay(desk.hotel, NOTIFIED_MOVED_TO_TODAY, NOTIFIED_NIGHTS);
      const response = await sendBookingChange(
        { api, token: customer.accessToken },
        booking.id,
        buildChangeBody(buildBookingBody(desk.room.id, moved))
      );
      return { response, bookingId: booking.id };
    },
  },
  {
    name: 'cancelled',
    type: 'BOOKING_CANCELLED',
    status: HttpStatus.Ok,
    mails: 2,
    perform: async ({ api, customer, desk }) => {
      const booking = await bookAtHotelOf(api, { customer, desk });
      const response = await sendBookingCancel({ api, token: customer.accessToken }, booking.id);
      return { response, bookingId: booking.id };
    },
  },
];

/** Who is not told of a customer's booking: the customer, and a receptionist of another hotel. */
const NOT_TOLD = [
  {
    name: 'the customer',
    pick: (who: { customer: SignedInCustomer; strangerDesk: NotifiedDesk }) =>
      readRecipient(who.customer),
  },
  {
    name: 'a receptionist of another hotel',
    pick: (who: { customer: SignedInCustomer; strangerDesk: NotifiedDesk }) => who.strangerDesk,
  },
];

for (const row of CUSTOMER_EVENTS) {
  test(`B-22 AC-1: a customer's ${row.name} booking gives each receptionist of its hotel one notification and one e-mail @BKG-NTF-001 @BKG-EVT-001`, async ({
    api,
    customer,
    hotelDesks,
  }) => {
    const { response, bookingId } = await row.perform({ api, customer, desk: hotelDesks[0]! });

    expect(response.status(), await response.text()).toBe(row.status);
    const delivered = await Promise.all(
      hotelDesks.map(desk =>
        expectOneDelivery(api, desk, { bookingId, type: row.type, mails: row.mails })
      )
    );
    for (const notification of delivered)
      expect(notification).toMatchObject({
        type: row.type,
        bookingId,
        hotelName: hotelDesks[0]!.hotel.name,
        read: false,
        reason: null,
      });
  });

  for (const other of NOT_TOLD) {
    test(`B-22 AC-1: a customer's ${row.name} booking gives ${other.name} no notification and no e-mail @BKG-NTF-001`, async ({
      api,
      customer,
      hotelDesks,
      strangerDesk,
    }) => {
      const { response, bookingId } = await row.perform({ api, customer, desk: hotelDesks[0]! });
      expect(response.status(), await response.text()).toBe(row.status);
      await expectOneDelivery(api, hotelDesks[0]!, { bookingId, type: row.type, mails: row.mails });

      await expectNoDelivery(api, other.pick({ customer, strangerDesk }), bookingId);
    });
  }

  test(`B-22 AC-1: each receptionist told of a customer's ${row.name} booking reads it at /desk/bookings/{bookingId} @BKG-NTF-001 @BKG-DESK-001`, async ({
    api,
    customer,
    hotelDesks,
  }) => {
    const { response, bookingId } = await row.perform({ api, customer, desk: hotelDesks[0]! });
    expect(response.status(), await response.text()).toBe(row.status);
    await Promise.all(
      hotelDesks.map(desk =>
        expectOneDelivery(api, desk, { bookingId, type: row.type, mails: row.mails })
      )
    );

    const reads = await Promise.all(
      hotelDesks.map(desk => expectDeskBooking(api, desk.token, bookingId))
    );

    for (const read of reads) expect(read.id).toBe(bookingId);
  });
}

test('B-22 AC-1: the receptionists told are those assigned to the hotel when the booking is made, not when it was added @BKG-NTF-001', async ({
  api,
  made,
  admin,
  customer,
  hotelDesks,
}) => {
  const [kept, removed] = hotelDesks;
  const added = await createSignedInUser(api, made, {
    role: AccountRole.Receptionist,
    status: AccountStatus.Active,
  });
  const assigned = await sendHotelUpdate(
    api,
    { token: admin.token, hotelId: kept!.hotel.id },
    buildHotelSave({
      name: kept!.hotel.name,
      timeZone: kept!.hotel.timeZone,
      receptionistIds: [kept!.id, added.user.id],
    })
  );
  expect(assigned.status(), await assigned.text()).toBe(HttpStatus.Ok);

  const { response, bookingId } = await CUSTOMER_EVENTS[0]!.perform({
    api,
    customer,
    desk: kept!,
  });

  expect(response.status(), await response.text()).toBe(HttpStatus.Created);
  const recipient = { token: added.token, email: added.user.email };
  await expectOneDelivery(api, recipient, { bookingId, type: 'BOOKING_CREATED', mails: 1 });
  await expectOneDelivery(api, kept!, { bookingId, type: 'BOOKING_CREATED', mails: 1 });
  await expectNoDelivery(api, removed!, bookingId);
});

test('B-16 AC-7: a change and then a cancellation of one booking store one event each @BKG-EVT-001', async ({
  api,
  customer,
  hotelDesks,
}) => {
  const desk = hotelDesks[0]!;
  const changed = await CUSTOMER_EVENTS[1]!.perform({ api, customer, desk });
  expect(changed.response.status(), await changed.response.text()).toBe(HttpStatus.Ok);

  const cancelled = await sendBookingCancel(
    { api, token: customer.accessToken },
    changed.bookingId
  );

  expect(cancelled.status(), await cancelled.text()).toBe(HttpStatus.Ok);
  await expectAnnounced(api, desk, {
    bookingId: changed.bookingId,
    types: ['BOOKING_CREATED', 'BOOKING_CHANGED', 'BOOKING_CANCELLED'],
  });
});

/** The customer moves a booking of the first hotel to the room of the other hotel: the answer (the test asserts its status) and the booking. */
async function changeToOtherHotel(
  api: APIRequestContext,
  who: { customer: SignedInCustomer; from: NotifiedDesk; to: NotifiedDesk }
): Promise<CustomerDone> {
  const booking = await bookAtHotelOf(api, { customer: who.customer, desk: who.from });
  const moved = buildHotelStay(who.to.hotel, NOTIFIED_MOVED_TO_TODAY, NOTIFIED_NIGHTS);
  const response = await sendBookingChange(
    { api, token: who.customer.accessToken },
    booking.id,
    buildChangeBody(buildBookingBody(who.to.room.id, moved))
  );
  return { response, bookingId: booking.id };
}

test('B-22 AC-1: a booking changed to a room of another hotel gives the receptionist of the new hotel one notification and one e-mail, and they read it @BKG-NTF-001 @BKG-DESK-001', async ({
  api,
  customer,
  hotelDesks,
  strangerDesk,
}) => {
  const { response, bookingId } = await changeToOtherHotel(api, {
    customer,
    from: hotelDesks[0]!,
    to: strangerDesk,
  });

  expect(response.status(), await response.text()).toBe(HttpStatus.Ok);
  const notification = await expectOneDelivery(api, strangerDesk, {
    bookingId,
    type: 'BOOKING_CHANGED',
    mails: 1,
  });
  expect(notification).toMatchObject({ hotelName: strangerDesk.hotel.name, read: false });
  expect((await expectDeskBooking(api, strangerDesk.token, bookingId)).hotel.id).toBe(
    strangerDesk.hotel.id
  );
});

test('B-22 AC-1: a booking changed to a room of another hotel gives the receptionists of the previous hotel no e-mail about the change @BKG-NTF-001', async ({
  api,
  customer,
  hotelDesks,
  strangerDesk,
}) => {
  const { response, bookingId } = await changeToOtherHotel(api, {
    customer,
    from: hotelDesks[0]!,
    to: strangerDesk,
  });
  expect(response.status(), await response.text()).toBe(HttpStatus.Ok);
  await expectOneDelivery(api, strangerDesk, { bookingId, type: 'BOOKING_CHANGED', mails: 1 });
  // A later booking of the customer at the previous hotel: the worker sends e-mails one by one in the order of the events, so once
  // its e-mail reached each previous receptionist, any e-mail of the change that was going to reach them has too.
  const later = await bookAtHotelOf(api, {
    customer,
    desk: hotelDesks[0]!,
    fromToday: NOTIFIED_LATER_FROM_TODAY,
  });
  await Promise.all(
    hotelDesks.map(desk =>
      expectOneDelivery(api, desk, { bookingId: later.id, type: 'BOOKING_CREATED', mails: 1 })
    )
  );

  const counts = await Promise.all(
    hotelDesks.map(async desk => (await waitForMails(api, desk, { bookingId, count: 1 })).length)
  );

  expect(counts).toEqual([1, 1]);
});
