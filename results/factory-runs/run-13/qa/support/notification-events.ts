import { expect, type APIRequestContext } from '@playwright/test';
import type { Session } from './accounts.ts';
import { readSession } from './accounts.ts';
import { buildBookingBody, buildHotelStay } from './bookings.ts';
import { buildChangeBody, sendBookingCancel, sendBookingChange } from './booking-change.ts';
import {
  buildDeskChange,
  createConfirmedDeskBooking,
  DESK_MOVED_FROM_TODAY,
  DESK_MOVED_NIGHTS,
  sendDeskCancel,
  sendDeskChange,
} from './desk-change.ts';
import { buildDeskCreateBody, createDeskBooking } from './desk-create.ts';
import {
  DeskAnswer,
  createStayInState,
  expectDeskAnswered,
  sendDeskAnswer,
} from './desk-answers.ts';
import { DESK_REJECTION_REASON, type BrowserDesk } from './desk.ts';
import { StoredStatus } from './free-rooms.ts';
import { HttpStatus } from './http.ts';
import {
  announceToCustomer,
  bookAtHotelOf,
  NOTIFIED_LATER_FROM_TODAY,
  NOTIFIED_MOVED_TO_TODAY,
  NOTIFIED_NIGHTS,
  readRecipient,
  waitForNotification,
  type Recipient,
} from './notifications.ts';
import type { SignedInCustomer } from './profile.ts';

/** A customer with a phone and the front desk of the hotel they book: the two people whose notifications a test reads. */
export interface NotifiedPair {
  api: APIRequestContext;
  desk: BrowserDesk;
  customer: SignedInCustomer & { phone: string };
}

/** Who looks at the bell: the one signed in and what the API says of their notifications. */
export enum NotifiedRole {
  Customer = 'customer',
  Receptionist = 'receptionist',
}

/** The session of a role's user and the notification side of that user. */
export interface NotifiedViewer {
  session: Session;
  who: Recipient;
}

/** The events a person's action makes: what the front desk does for a customer and what a customer does for the front desk. */
export enum NotifiedEvent {
  Confirmed = 'confirmed',
  CallRequested = 'callRequested',
  Rejected = 'rejected',
  ChangedByDesk = 'changedByDesk',
  CancelledByDesk = 'cancelledByDesk',
  CreatedByDesk = 'createdByDesk',
  Created = 'created',
  ChangedByCustomer = 'changedByCustomer',
  CancelledByCustomer = 'cancelledByCustomer',
}

/** The side that reads the notification an event makes. */
export const EVENT_RECIPIENT: Record<NotifiedEvent, NotifiedRole> = {
  [NotifiedEvent.Confirmed]: NotifiedRole.Customer,
  [NotifiedEvent.CallRequested]: NotifiedRole.Customer,
  [NotifiedEvent.Rejected]: NotifiedRole.Customer,
  [NotifiedEvent.ChangedByDesk]: NotifiedRole.Customer,
  [NotifiedEvent.CancelledByDesk]: NotifiedRole.Customer,
  [NotifiedEvent.CreatedByDesk]: NotifiedRole.Customer,
  [NotifiedEvent.Created]: NotifiedRole.Receptionist,
  [NotifiedEvent.ChangedByCustomer]: NotifiedRole.Receptionist,
  [NotifiedEvent.CancelledByCustomer]: NotifiedRole.Receptionist,
};

/** The type of notification (contract `NotificationType`) each event makes. */
const EVENT_TYPE: Record<NotifiedEvent, string> = {
  [NotifiedEvent.Confirmed]: 'BOOKING_CONFIRMED',
  [NotifiedEvent.CallRequested]: 'BOOKING_CALL_REQUESTED',
  [NotifiedEvent.Rejected]: 'BOOKING_REJECTED',
  [NotifiedEvent.ChangedByDesk]: 'BOOKING_CHANGED',
  [NotifiedEvent.CancelledByDesk]: 'BOOKING_CANCELLED',
  [NotifiedEvent.CreatedByDesk]: 'BOOKING_CREATED',
  [NotifiedEvent.Created]: 'BOOKING_CREATED',
  [NotifiedEvent.ChangedByCustomer]: 'BOOKING_CHANGED',
  [NotifiedEvent.CancelledByCustomer]: 'BOOKING_CANCELLED',
};

/** The stay a customer's first booking has, and the nights of the one the desk creates. */
const DESK_CREATED_FROM_TODAY = 25;

/** The person whose notifications a test reads: the customer, or the receptionist of the pair's hotel. */
export function readViewer(pair: NotifiedPair, role: NotifiedRole): NotifiedViewer {
  if (role === NotifiedRole.Customer)
    return { session: readSession(pair.customer.user), who: readRecipient(pair.customer) };
  return {
    session: pair.desk.session,
    who: { token: pair.desk.token, email: pair.desk.session.user.email },
  };
}

async function answerRequestedStay(
  pair: NotifiedPair,
  answer: DeskAnswer,
  reason?: string
): Promise<string> {
  const bookingId = await createStayInState(pair.api, pair.desk, {
    customerId: pair.customer.user.id,
    status: StoredStatus.Requested,
  });
  await expectDeskAnswered(
    await sendDeskAnswer(
      pair.api,
      { token: pair.desk.token, bookingId, answer },
      reason === undefined ? {} : { reason }
    )
  );
  return bookingId;
}

async function changeAtDesk(pair: NotifiedPair): Promise<string> {
  const booking = await createConfirmedDeskBooking(pair.api, pair.desk, pair.customer.user.id);
  const response = await sendDeskChange(
    pair.api,
    { token: pair.desk.token, bookingId: booking.id },
    buildDeskChange(pair.desk, { fromToday: DESK_MOVED_FROM_TODAY, nights: DESK_MOVED_NIGHTS })
  );
  expect(response.status(), await response.text()).toBe(HttpStatus.Ok);
  return booking.id;
}

async function cancelAtDesk(pair: NotifiedPair): Promise<string> {
  const booking = await createConfirmedDeskBooking(pair.api, pair.desk, pair.customer.user.id);
  const response = await sendDeskCancel(pair.api, {
    token: pair.desk.token,
    bookingId: booking.id,
  });
  expect(response.status(), await response.text()).toBe(HttpStatus.Ok);
  return booking.id;
}

async function createAtDesk(pair: NotifiedPair): Promise<string> {
  const stay = buildHotelStay(pair.desk.hotel, DESK_CREATED_FROM_TODAY, NOTIFIED_NIGHTS);
  const booking = await createDeskBooking(
    pair.api,
    pair.desk.token,
    buildDeskCreateBody(pair.desk.room.id, stay, { email: pair.customer.user.email })
  );
  return booking.id;
}

async function changeAsCustomer(pair: NotifiedPair): Promise<string> {
  const booking = await bookAtHotelOf(pair.api, pair);
  const stay = buildHotelStay(pair.desk.hotel, NOTIFIED_MOVED_TO_TODAY, NOTIFIED_NIGHTS);
  const response = await sendBookingChange(
    { api: pair.api, token: pair.customer.accessToken },
    booking.id,
    buildChangeBody(buildBookingBody(pair.desk.room.id, stay))
  );
  expect(response.status(), await response.text()).toBe(HttpStatus.Ok);
  return booking.id;
}

async function cancelAsCustomer(pair: NotifiedPair): Promise<string> {
  const booking = await bookAtHotelOf(pair.api, pair);
  const response = await sendBookingCancel(
    { api: pair.api, token: pair.customer.accessToken },
    booking.id
  );
  expect(response.status(), await response.text()).toBe(HttpStatus.Ok);
  return booking.id;
}

const EVENT_ACTIONS: Record<NotifiedEvent, (pair: NotifiedPair) => Promise<string>> = {
  [NotifiedEvent.Confirmed]: pair => answerRequestedStay(pair, DeskAnswer.Confirm),
  [NotifiedEvent.CallRequested]: pair => answerRequestedStay(pair, DeskAnswer.RequestCall),
  [NotifiedEvent.Rejected]: pair =>
    answerRequestedStay(pair, DeskAnswer.Reject, DESK_REJECTION_REASON),
  [NotifiedEvent.ChangedByDesk]: changeAtDesk,
  [NotifiedEvent.CancelledByDesk]: cancelAtDesk,
  [NotifiedEvent.CreatedByDesk]: createAtDesk,
  [NotifiedEvent.Created]: async pair => (await bookAtHotelOf(pair.api, pair)).id,
  [NotifiedEvent.ChangedByCustomer]: changeAsCustomer,
  [NotifiedEvent.CancelledByCustomer]: cancelAsCustomer,
};

/** Makes the event happen as its actor does through the API and waits until its recipient's list holds the notification; returns the booking it is about. */
export async function createNotification(
  pair: NotifiedPair,
  event: NotifiedEvent
): Promise<string> {
  const bookingId = await EVENT_ACTIONS[event](pair);
  await waitForNotification(pair.api, readViewer(pair, EVENT_RECIPIENT[event]).who, {
    bookingId,
    type: EVENT_TYPE[event],
  });
  return bookingId;
}

/** Gives the role's user `count` unread notifications (one per booking, newest last) and returns the booking ids in the order they were made. */
export async function createUnread(
  pair: NotifiedPair,
  role: NotifiedRole,
  count: number
): Promise<string[]> {
  if (role === NotifiedRole.Customer)
    return announceToCustomer(pair.api, {
      desk: pair.desk,
      customer: pair.customer,
      days: Array.from({ length: count }, (_, index) => NOTIFIED_LATER_FROM_TODAY + index),
      settle: true,
    });
  const ids: string[] = [];
  for (let index = 0; index < count; index++) {
    const booking = await bookAtHotelOf(pair.api, {
      customer: pair.customer,
      desk: pair.desk,
      fromToday: NOTIFIED_LATER_FROM_TODAY + index * (NOTIFIED_NIGHTS + 1),
    });
    await waitForNotification(pair.api, readViewer(pair, role).who, {
      bookingId: booking.id,
      type: 'BOOKING_CREATED',
    });
    ids.push(booking.id);
  }
  return ids;
}
