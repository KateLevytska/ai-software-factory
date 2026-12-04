import { expect, type APIRequestContext, type APIResponse } from '@playwright/test';
import type { Made } from './accounts.ts';
import {
  createCustomerStay,
  createNamedCustomer,
  DESK_REJECTION_REASON,
  type DeskBooking,
  type FrontDesk,
} from './desk.ts';
import { StoredStatus } from './free-rooms.ts';
import { buildLetterToken } from './hotels.ts';
import { buildBearer, HttpStatus } from './http.ts';

/** The three answers of the front desk (contract operations of B-19) and the state each leads to. */
export enum DeskAnswer {
  Confirm = 'confirm',
  RequestCall = 'request-call',
  Reject = 'reject',
}

/** The state of a booking after each answer. */
export const STATE_AFTER_ANSWER: Record<DeskAnswer, string> = {
  [DeskAnswer.Confirm]: 'CONFIRMED',
  [DeskAnswer.RequestCall]: 'NEEDS_CALL',
  [DeskAnswer.Reject]: 'REJECTED',
};

/** What `sendDeskAnswer` sends: only a rejection has a body, and only when `reason` is given. */
export interface DeskAnswerOptions {
  reason?: unknown;
  /** A body sent as it is (a JSON object without `reason`), instead of one built from `reason`. */
  body?: Record<string, never>;
}

/** POST /desk/bookings/{id}/{answer}, answered as it is; no token sends no session. */
export async function sendDeskAnswer(
  api: APIRequestContext,
  call: { token: string | undefined; bookingId: string; answer: DeskAnswer },
  options: DeskAnswerOptions = {}
): Promise<APIResponse> {
  return api.post(`desk/bookings/${call.bookingId}/${call.answer}`, {
    headers: call.token ? buildBearer(call.token) : {},
    ...(options.body ? { data: options.body } : {}),
    ...(options.reason === undefined ? {} : { data: { reason: options.reason } }),
  });
}

/** The answer a desk call sent, checked 200 (the body is shown when it is not), with the booking it carries. */
export async function expectDeskAnswered(response: APIResponse): Promise<DeskBooking> {
  expect(response.status(), await response.text()).toBe(HttpStatus.Ok);
  return (await response.json()) as DeskBooking;
}

/** The stay of a stored booking of the desk's room, far from the change window. */
const ANSWER_STAY_FROM_TODAY = 20;
const ANSWER_STAY_NIGHTS = 2;

/** The day a stay that ended starts, counted from the hotel's today. */
const ENDED_STAY_FROM_TODAY = -10;

/** Stores a booking of a customer in the desk's hotel in a state, and returns its id. */
export async function createStayInState(
  api: APIRequestContext,
  desk: FrontDesk,
  stay: { customerId: string; status: StoredStatus; ended?: boolean }
): Promise<string> {
  return createCustomerStay(api, desk, {
    customerId: stay.customerId,
    status: stay.status,
    fromToday: stay.ended ? ENDED_STAY_FROM_TODAY : ANSWER_STAY_FROM_TODAY,
    nights: ANSWER_STAY_NIGHTS,
    ...(stay.status === StoredStatus.Rejected ? { rejectionReason: DESK_REJECTION_REASON } : {}),
  });
}

/** A booking of a customer of the test, whom the desk's card names by the customer's unique last name. */
export interface GuestBooking {
  id: string;
  firstName: string;
  lastName: string;
}

/** Stores a booking of a new customer (a unique last name) in the desk's hotel in a state, through `createStayInState`. */
export async function createGuestBooking(
  visit: { api: APIRequestContext; made: Made },
  desk: FrontDesk,
  stay: { status: StoredStatus }
): Promise<GuestBooking> {
  const customer = await createNamedCustomer(visit.api, visit.made, {
    lastName: buildLetterToken(),
  });
  const id = await createStayInState(visit.api, desk, {
    customerId: customer.id,
    status: stay.status,
  });
  return { id, firstName: customer.firstName, lastName: customer.lastName };
}

/** Answers a booking through the API as another desk would, and checks it was accepted (200): what a page open meanwhile has not seen. */
export async function submitDeskAnswer(
  api: APIRequestContext,
  call: { token: string; bookingId: string; answer: DeskAnswer },
  options: DeskAnswerOptions = {}
): Promise<DeskBooking> {
  return expectDeskAnswered(await sendDeskAnswer(api, call, options));
}
