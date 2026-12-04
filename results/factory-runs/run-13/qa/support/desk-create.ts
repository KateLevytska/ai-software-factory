import { expect, type APIRequestContext, type APIResponse } from '@playwright/test';
import type { Made } from './accounts.ts';
import { buildHotelStay, DEFAULT_NIGHTS } from './bookings.ts';
import type { Stay } from './dates.ts';
import {
  createCustomerStay,
  createNamedCustomer,
  type DeskBooking,
  type FrontDesk,
} from './desk.ts';
import { buildPhone, StoredStatus } from './free-rooms.ts';
import { buildLetterToken } from './hotels.ts';
import { RuleId } from './rule-id.ts';
import { FIRST_DAY, FIRST_NIGHTS } from './stay-rules.ts';
import {
  buildOptionalBearer,
  hasStatus,
  HttpStatus,
  listProblemFields,
  readProblem,
  type Problem,
} from './http.ts';

const DEFAULT_VISITOR_FIRST_NAME = 'Qa';

/** The path of the desk's booking creation, as the browser's recorded requests name it. */
export const DESK_BOOKINGS_PATH = '/desk/bookings';

/** The visitor of a desk booking: no account, a name and a phone (contract `Visitor`). */
export interface Visitor {
  firstName: string;
  lastName: string;
  phone: string;
}

/** The body of POST /desk/bookings (contract `DeskBookingCreate`): exactly one of `email` and `visitor`. */
export interface DeskCreateBody extends Stay {
  roomId: string;
  guests: number;
  email?: string;
  visitor?: Visitor;
}

/** A new visitor whose last name is unique; `overrides` change what a test is about. */
export function buildVisitor(overrides: Partial<Visitor> = {}): Visitor {
  return {
    firstName: DEFAULT_VISITOR_FIRST_NAME,
    lastName: buildLetterToken(),
    phone: buildPhone(),
    ...overrides,
  };
}

/** The body of a desk booking of a room for a stay; `who` names the customer or the visitor, `guests` is one unless it says. */
export function buildDeskCreateBody(
  roomId: string,
  stay: Stay,
  who: Partial<Pick<DeskCreateBody, 'email' | 'visitor' | 'guests'>>
): DeskCreateBody {
  return { roomId, guests: 1, ...stay, ...who };
}

/** POST /desk/bookings with any body, answered as it is; no token sends no session. */
export async function sendDeskCreate(
  api: APIRequestContext,
  token: string | undefined,
  data: unknown
): Promise<APIResponse> {
  return api.post('desk/bookings', { headers: buildOptionalBearer(token), data });
}

/** Books at the desk for a visitor and checks it was accepted (201): the witness that a refused request stored nothing, and a setup step. */
export async function createDeskBooking(
  api: APIRequestContext,
  token: string,
  data: DeskCreateBody
): Promise<DeskBooking> {
  const response = await sendDeskCreate(api, token, data);
  if (!hasStatus(response, HttpStatus.Created))
    throw new Error(`POST /desk/bookings answered ${response.status()}: ${await response.text()}`);
  return (await response.json()) as DeskBooking;
}
/** The distinct fields a problem blames, each by its last part (`visitor.phone` and `phone` are `phone`): one field may carry several messages. */
export function listBlamedFields(problem: Problem): Set<string> {
  return new Set(listProblemFields(problem).map(name => name.split('.').pop() ?? name));
}

/** The first night of the stays of these tests, counted from the hotel's today: far from the change window. */
const DESK_FROM_TODAY = 20;

/** The stay of a booking the desk makes when the test is not about the stay. */
export function buildDeskStay(desk: FrontDesk): Stay {
  return buildHotelStay(desk.hotel, DESK_FROM_TODAY, DEFAULT_NIGHTS);
}

/** What a desk booking of a stay is for: a new visitor unless `email` or `visitor` says otherwise. */
export type GuestBookingOptions = { stay: Stay } & Partial<
  Pick<DeskCreateBody, 'email' | 'visitor' | 'guests'>
>;

/** POST /desk/bookings of the desk's room as `options` say; answered as it is. */
export async function sendGuestBooking(
  api: APIRequestContext,
  desk: FrontDesk,
  options: GuestBookingOptions
): Promise<APIResponse> {
  const { stay, ...overrides } = options;
  const who = overrides.email === undefined ? { visitor: buildVisitor() } : {};
  return sendDeskCreate(
    api,
    desk.token,
    buildDeskCreateBody(desk.room.id, stay, { ...who, ...overrides })
  );
}

/** POST /desk/bookings of the desk's room for a new visitor; answered as it is. */
export async function sendVisitorBooking(
  api: APIRequestContext,
  desk: FrontDesk,
  stay: Stay
): Promise<APIResponse> {
  return sendGuestBooking(api, desk, { stay });
}

/** The witness that a refused request stored nothing: a new visitor books the very stay now and is CONFIRMED. */
export async function expectStayStillFree(
  api: APIRequestContext,
  desk: FrontDesk,
  stay: Stay
): Promise<void> {
  const booked = await createDeskBooking(
    api,
    desk.token,
    buildDeskCreateBody(desk.room.id, stay, { visitor: buildVisitor() })
  );
  expect(booked.status).toBe('CONFIRMED');
}

/** A customer's CONFIRMED booking of the desk's room, stored through test support: the stay [FIRST_DAY, FIRST_DAY + FIRST_NIGHTS). */
export async function createFirstStay(
  api: APIRequestContext,
  made: Made,
  desk: FrontDesk
): Promise<void> {
  const customer = await createNamedCustomer(api, made, { lastName: buildLetterToken() });
  await createCustomerStay(api, desk, {
    customerId: customer.id,
    status: StoredStatus.Confirmed,
    fromToday: FIRST_DAY,
    nights: FIRST_NIGHTS,
  });
}

/** A stay refused as BKG-INV-003 says: 422 naming the rule and the field that is wrong. */
export async function expectStayRefused(response: APIResponse, field: string): Promise<void> {
  expect(response.status()).toBe(HttpStatus.Unprocessable);
  const problem = await readProblem(response);
  expect(problem.rule).toBe(RuleId.BkgInv003);
  expect(listProblemFields(problem)).toContain(field);
}

/** Books a room of the desk's hotel for a new visitor through the API and checks it was accepted (201): the rival booking a test races or blocks a stay with. */
export async function bookRoomForVisitor(
  api: APIRequestContext,
  desk: FrontDesk,
  target: { stay: Stay; roomId?: string }
): Promise<DeskBooking> {
  const body = buildDeskCreateBody(target.roomId ?? desk.room.id, target.stay, {
    visitor: buildVisitor(),
  });
  return createDeskBooking(api, desk.token, body);
}
