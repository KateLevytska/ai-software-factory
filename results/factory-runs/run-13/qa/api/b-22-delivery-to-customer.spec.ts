import type { APIRequestContext, APIResponse } from '@playwright/test';
import {
  buildDeskChange,
  DESK_MOVED_FROM_TODAY,
  DESK_MOVED_NIGHTS,
  sendDeskCancel,
  sendDeskChange,
} from '../support/desk-change.ts';
import { buildDeskStay, sendGuestBooking, sendVisitorBooking } from '../support/desk-create.ts';
import { createStayInState, DeskAnswer, sendDeskAnswer } from '../support/desk-answers.ts';
import { DESK_REJECTION_REASON } from '../support/desk.ts';
import { expect } from '../support/fixtures.ts';
import { test } from '../support/fixtures/notifications.ts';
import { StoredStatus } from '../support/free-rooms.ts';
import { HttpStatus } from '../support/http.ts';
import {
  bookAtHotelOf,
  expectNoDelivery,
  expectOneDelivery,
  listNotificationsOfBooking,
  NOTIFIED_LATER_FROM_TODAY,
  readNotifications,
  readRecipient,
  waitForMails,
  type NotifiedDesk,
} from '../support/notifications.ts';
import type { SignedInCustomer } from '../support/profile.ts';

/** What a receptionist's request came to: its answer (the test asserts its status) and the booking it is about. */
interface DeskDone {
  response: APIResponse;
  bookingId: string;
}

interface DeskEvent {
  name: string;
  type: string;
  /** The task whose event the receptionist's action stores. */
  task: string;
  status: HttpStatus;
  perform: (
    api: APIRequestContext,
    desk: NotifiedDesk,
    customer: SignedInCustomer
  ) => Promise<DeskDone>;
}

/** Answers a REQUESTED booking of the customer as the desk does. */
async function answerRequested(
  api: APIRequestContext,
  desk: NotifiedDesk,
  options: { customer: SignedInCustomer; answer: DeskAnswer; reason?: string }
): Promise<DeskDone> {
  const bookingId = await createStayInState(api, desk, {
    customerId: options.customer.user.id,
    status: StoredStatus.Requested,
  });
  const response = await sendDeskAnswer(
    api,
    { token: desk.token, bookingId, answer: options.answer },
    { reason: options.reason }
  );
  return { response, bookingId };
}

/** A CONFIRMED booking of the customer, which the desk changes or cancels. */
async function createConfirmedStay(
  api: APIRequestContext,
  desk: NotifiedDesk,
  customer: SignedInCustomer
): Promise<string> {
  return createStayInState(api, desk, {
    customerId: customer.user.id,
    status: StoredStatus.Confirmed,
  });
}

/** What a receptionist does with a booking, as the desk does it. */
const DESK_EVENTS: DeskEvent[] = [
  {
    name: 'confirmation',
    type: 'BOOKING_CONFIRMED',
    task: 'B-19',
    status: HttpStatus.Ok,
    perform: (api, desk, customer) =>
      answerRequested(api, desk, { customer, answer: DeskAnswer.Confirm }),
  },
  {
    name: 'request to call',
    type: 'BOOKING_CALL_REQUESTED',
    task: 'B-19',
    status: HttpStatus.Ok,
    perform: (api, desk, customer) =>
      answerRequested(api, desk, { customer, answer: DeskAnswer.RequestCall }),
  },
  {
    name: 'rejection',
    type: 'BOOKING_REJECTED',
    task: 'B-19',
    status: HttpStatus.Ok,
    perform: (api, desk, customer) =>
      answerRequested(api, desk, {
        customer,
        answer: DeskAnswer.Reject,
        reason: DESK_REJECTION_REASON,
      }),
  },
  {
    name: 'change',
    type: 'BOOKING_CHANGED',
    task: 'B-20',
    status: HttpStatus.Ok,
    perform: async (api, desk, customer) => {
      const bookingId = await createConfirmedStay(api, desk, customer);
      const response = await sendDeskChange(
        api,
        { token: desk.token, bookingId },
        buildDeskChange(desk, { fromToday: DESK_MOVED_FROM_TODAY, nights: DESK_MOVED_NIGHTS })
      );
      return { response, bookingId };
    },
  },
  {
    name: 'cancellation',
    type: 'BOOKING_CANCELLED',
    task: 'B-20',
    status: HttpStatus.Ok,
    perform: async (api, desk, customer) => {
      const bookingId = await createConfirmedStay(api, desk, customer);
      return { response: await sendDeskCancel(api, { token: desk.token, bookingId }), bookingId };
    },
  },
  {
    name: 'new booking for a customer',
    type: 'BOOKING_CREATED',
    task: 'B-21',
    status: HttpStatus.Created,
    perform: async (api, desk, customer) => {
      const response = await sendGuestBooking(api, desk, {
        stay: buildDeskStay(desk),
        email: customer.user.email,
      });
      const bookingId = response.ok() ? ((await response.json()) as { id: string }).id : '';
      return { response, bookingId };
    },
  },
];

/** The customer was told once of the event, and of nothing else about the booking. */
async function expectOnlyThisEvent(
  api: APIRequestContext,
  customer: SignedInCustomer,
  about: { bookingId: string; type: string }
): Promise<void> {
  await expectOneDelivery(api, readRecipient(customer), { ...about, mails: 1 });
  const told = await listNotificationsOfBooking(api, customer.accessToken, about.bookingId);
  expect(told.map(item => item.type)).toEqual([about.type]);
}

/** The receptionist's action, whose answer is asserted, and the customer told once of its event and of nothing else about the booking. */
async function expectOneEventStored(
  actors: { api: APIRequestContext; customer: SignedInCustomer; desk: NotifiedDesk },
  row: DeskEvent
): Promise<APIResponse> {
  const { response, bookingId } = await row.perform(actors.api, actors.desk, actors.customer);
  expect(response.status(), await response.text()).toBe(row.status);
  await expectOnlyThisEvent(actors.api, actors.customer, { bookingId, type: row.type });
  return response;
}

for (const row of DESK_EVENTS.filter(event => event.task === 'B-19'))
  test(`B-19 AC-6: a receptionist's ${row.name} stores one event, announced once to the customer @BKG-EVT-001`, async ({
    api,
    customer,
    hotelDesks,
  }) => {
    const response = await expectOneEventStored({ api, customer, desk: hotelDesks[0]! }, row);

    expect(response.status()).toBe(row.status);
  });

for (const row of DESK_EVENTS.filter(event => event.task === 'B-20'))
  test(`B-20 AC-6: a receptionist's ${row.name} stores one event, announced once to the customer @BKG-EVT-001`, async ({
    api,
    customer,
    hotelDesks,
  }) => {
    const response = await expectOneEventStored({ api, customer, desk: hotelDesks[0]! }, row);

    expect(response.status()).toBe(row.status);
  });

for (const row of DESK_EVENTS.filter(event => event.task === 'B-21'))
  test(`B-21 AC-6: a receptionist's ${row.name} stores one event, announced once to the customer @BKG-EVT-001`, async ({
    api,
    customer,
    hotelDesks,
  }) => {
    const response = await expectOneEventStored({ api, customer, desk: hotelDesks[0]! }, row);

    expect(response.status()).toBe(row.status);
  });

for (const row of DESK_EVENTS) {
  test(`B-22 AC-2: a receptionist's ${row.name} gives the customer one notification and one e-mail @BKG-NTF-001`, async ({
    api,
    customer,
    hotelDesks,
  }) => {
    const { response, bookingId } = await row.perform(api, hotelDesks[0]!, customer);

    expect(response.status(), await response.text()).toBe(row.status);
    const notification = await expectOneDelivery(api, readRecipient(customer), {
      bookingId,
      type: row.type,
      mails: 1,
    });
    expect(notification).toMatchObject({
      bookingId,
      hotelName: hotelDesks[0]!.hotel.name,
      read: false,
    });
  });

  test(`B-22 AC-2: a receptionist's ${row.name} gives the receptionists of the hotel none @BKG-NTF-001`, async ({
    api,
    customer,
    hotelDesks,
  }) => {
    const { response, bookingId } = await row.perform(api, hotelDesks[0]!, customer);
    expect(response.status(), await response.text()).toBe(row.status);
    await expectOneDelivery(api, readRecipient(customer), { bookingId, type: row.type, mails: 1 });

    await Promise.all(hotelDesks.map(desk => expectNoDelivery(api, desk, bookingId)));
  });
}

test('B-22 AC-2: a rejection carries its reason in the notification and in the e-mail @BKG-NTF-001', async ({
  api,
  customer,
  hotelDesks,
}) => {
  const { response, bookingId } = await answerRequested(api, hotelDesks[0]!, {
    customer,
    answer: DeskAnswer.Reject,
    reason: DESK_REJECTION_REASON,
  });
  expect(response.status(), await response.text()).toBe(HttpStatus.Ok);

  const notification = await expectOneDelivery(api, readRecipient(customer), {
    bookingId,
    type: 'BOOKING_REJECTED',
    mails: 1,
  });

  expect(notification.reason).toBe(DESK_REJECTION_REASON);
  const [mail] = await waitForMails(api, readRecipient(customer), { bookingId, count: 1 });
  expect(mail!.text).toContain(DESK_REJECTION_REASON);
});

test('B-22 AC-2: a confirmation carries no reason @BKG-NTF-001', async ({
  api,
  customer,
  hotelDesks,
}) => {
  const { response, bookingId } = await answerRequested(api, hotelDesks[0]!, {
    customer,
    answer: DeskAnswer.Confirm,
  });
  expect(response.status(), await response.text()).toBe(HttpStatus.Ok);

  const notification = await expectOneDelivery(api, readRecipient(customer), {
    bookingId,
    type: 'BOOKING_CONFIRMED',
    mails: 1,
  });

  expect(notification.reason).toBeNull();
});

test('B-21 AC-6: the receptionist who made the booking is its actor and is not notified of it @BKG-NTF-001 @BKG-EVT-001', async ({
  api,
  customer,
  hotelDesks,
}) => {
  const response = await sendGuestBooking(api, hotelDesks[0]!, {
    stay: buildDeskStay(hotelDesks[0]!),
    email: customer.user.email,
  });
  expect(response.status(), await response.text()).toBe(HttpStatus.Created);
  const { id: bookingId } = (await response.json()) as { id: string };
  await expectOneDelivery(api, readRecipient(customer), {
    bookingId,
    type: 'BOOKING_CREATED',
    mails: 1,
  });

  await expectNoDelivery(api, hotelDesks[0]!, bookingId);
});

test('B-22 AC-2: a booking made at the desk for a visitor notifies nobody @BKG-NTF-001', async ({
  api,
  customer,
  hotelDesks,
}) => {
  const visitorResponse = await sendVisitorBooking(
    api,
    hotelDesks[0]!,
    buildDeskStay(hotelDesks[0]!)
  );
  expect(visitorResponse.status(), await visitorResponse.text()).toBe(HttpStatus.Created);
  const { id: visitorBookingId } = (await visitorResponse.json()) as { id: string };
  // A customer's booking at the same hotel after it: the worker takes events in order, so once the receptionists
  // are told of it, the visitor's event has been handled too.
  const booked = await bookAtHotelOf(api, {
    customer,
    desk: hotelDesks[0]!,
    fromToday: NOTIFIED_LATER_FROM_TODAY,
  });
  await Promise.all(
    hotelDesks.map(desk =>
      expectOneDelivery(api, desk, { bookingId: booked.id, type: 'BOOKING_CREATED', mails: 1 })
    )
  );

  await Promise.all(hotelDesks.map(desk => expectNoDelivery(api, desk, visitorBookingId)));
  const totals = await Promise.all(
    hotelDesks.map(async desk => (await readNotifications(api, desk.token)).total)
  );
  expect(totals).toEqual([1, 1]);
});
