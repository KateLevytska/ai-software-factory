import { expect, type APIRequestContext, type APIResponse } from '@playwright/test';
import type { Made } from './accounts.ts';
import { buildHotelStay, createBookableRoom, type BookableRoom } from './bookings.ts';
import { addDays, buildInstantDaysAgo, readTodayIn } from './dates.ts';
import { createCustomerStay, createNamedCustomer, type FrontDesk } from './desk.ts';
import { DeskAnswer, expectDeskAnswered, sendDeskAnswer } from './desk-answers.ts';
import { buildDeskCreateBody, buildVisitor, createDeskBooking } from './desk-create.ts';
import { sendDeskCancel } from './desk-change.ts';
import { DESK_REJECTION_REASON } from './desk.ts';
import { createTestBooking, StoredStatus } from './free-rooms.ts';
import { buildLetterToken, type Caller } from './hotels.ts';
import { buildOptionalBearer, hasStatus, HttpStatus } from './http.ts';
import { changeStaffStatus, StaffAction } from './staff-status.ts';

/** The two reports of an admin (contract `buildStaffReport`, `buildHotelsReport`); the kind is the last part of the path. */
enum ReportKind {
  Staff = 'staff',
  Hotels = 'hotels',
}

/** A row of the staff report (contract `StaffReportRow`). */
export interface StaffReportRow {
  receptionistId: string;
  firstName: string | null;
  lastName: string | null;
  email: string;
  confirmed: number;
  rejected: number;
  callsRequested: number;
  created: number;
}

/** The staff report (contract `StaffReport`). */
export interface StaffReport {
  items: StaffReportRow[];
  empty: boolean;
}

/** A row of the hotels report (contract `HotelsReportRow`). */
export interface HotelsReportRow {
  hotelId: string;
  name: string;
  bookingsCreated: number;
  nights: number;
  revenue: { amount: number; currency: string };
  meanRating: number | null;
}

/** The hotels report (contract `HotelsReport`). */
export interface HotelsReport {
  items: HotelsReportRow[];
  empty: boolean;
}

/** The query of a report as strings, each of which a test may leave out or send wrong. */
export type ReportQuery = Record<string, string>;

/** GET /admin/reports/{kind} with any query, answered as it is; no token sends no session. */
export async function sendReport(
  api: APIRequestContext,
  call: { token: string | undefined; kind: ReportKind },
  query: ReportQuery
): Promise<APIResponse> {
  return api.get(`admin/reports/${call.kind}`, {
    headers: buildOptionalBearer(call.token),
    params: query,
  });
}

/** Both reports, for the tests that run over them. */
export const REPORT_KINDS = [ReportKind.Staff, ReportKind.Hotels];

/** How many days ago the bookings are made that a test wants made before its period. */
export const MADE_LONG_AGO_DAYS = 40;

/** GET /admin/reports/staff as the admin, answered as it is. */
export async function sendStaffReport(admin: Caller, query: ReportQuery): Promise<APIResponse> {
  return sendReport(admin.api, { token: admin.token, kind: ReportKind.Staff }, query);
}

/** GET /admin/reports/hotels as the admin, answered as it is. */
export async function sendHotelsReport(admin: Caller, query: ReportQuery): Promise<APIResponse> {
  return sendReport(admin.api, { token: admin.token, kind: ReportKind.Hotels }, query);
}

/** The staff report a response carries (its status is asserted by the test that asked). */
export async function readStaffReport(response: APIResponse): Promise<StaffReport> {
  return (await response.json()) as StaffReport;
}

/** The hotels report a response carries (its status is asserted by the test that asked). */
export async function readHotelsReport(response: APIResponse): Promise<HotelsReport> {
  return (await response.json()) as HotelsReport;
}

/** The staff report for a period (and a hotel), asserted 200: a setup or a witness of a test about something else. */
export async function expectStaffReport(admin: Caller, query: ReportQuery): Promise<StaffReport> {
  const response = await sendStaffReport(admin, query);
  expect(response.status(), await response.text()).toBe(HttpStatus.Ok);
  return readStaffReport(response);
}

/** The hotels report for a period (and a hotel), asserted 200: a setup or a witness of a test about something else. */
export async function expectHotelsReport(admin: Caller, query: ReportQuery): Promise<HotelsReport> {
  const response = await sendHotelsReport(admin, query);
  expect(response.status(), await response.text()).toBe(HttpStatus.Ok);
  return readHotelsReport(response);
}

/** Archives the receptionist as the admin does (200 asserted by the staff helper). */
export async function changeReceptionistToArchived(
  admin: Caller,
  receptionistId: string
): Promise<void> {
  if (admin.token === undefined) throw new Error('The admin has no token');
  await changeStaffStatus(admin.api, admin.token, {
    action: StaffAction.Archive,
    ids: [receptionistId],
  });
}

/** The row of the receptionist with that (unique) last name, or undefined when the report does not list them. */
export function findStaffRow(report: StaffReport, lastName: string): StaffReportRow | undefined {
  return report.items.find(row => row.lastName === lastName);
}

/** The row of the receptionist with that last name; throws when the report does not list them. */
export function readStaffRow(report: StaffReport, lastName: string): StaffReportRow {
  const row = findStaffRow(report, lastName);
  if (!row) throw new Error(`The staff report lists no receptionist named ${lastName}`);
  return row;
}

/** The row of the hotel; throws when the report does not list it. */
export function readHotelRow(report: HotelsReport, hotelId: string): HotelsReportRow {
  const row = report.items.find(item => item.hotelId === hotelId);
  if (!row) throw new Error(`The hotels report lists no hotel ${hotelId}`);
  return row;
}

/** The days of the period counted from today in the zone (a negative number is the past): `from` and `to` as the query takes them. */
export function buildReportPeriod(
  timeZone: string,
  fromToday: number,
  toToday: number
): { from: string; to: string } {
  const today = readTodayIn(timeZone);
  return { from: addDays(today, fromToday), to: addDays(today, toToday) };
}

/** The query of a report of one hotel for days counted from today in its zone. */
export function buildHotelReportQuery(
  hotel: { id: string; timeZone: string },
  days: [number, number]
): ReportQuery {
  return { ...buildReportPeriod(hotel.timeZone, ...days), hotelId: hotel.id };
}

/** What a receptionist does in a test: how many bookings of each kind (each in a stay of its own). */
export interface DeskWork {
  confirmed?: number;
  rejected?: number;
  calls?: number;
  created?: number;
  cancelledAfterConfirm?: number;
}

/** One booking of a customer a step acts on, and the day (from the hotel's today) its stay starts. */
interface DeskStep {
  api: APIRequestContext;
  desk: FrontDesk;
  customerId: string;
  fromToday: number;
}

/** The first stay of the work starts this many days ahead, and each next one this many days after the one before: far from the change window, never overlapping. */
const WORK_FIRST_DAY = 20;
const WORK_SLOT_DAYS = 4;
const WORK_NIGHTS = 1;

/** Stores a REQUESTED booking of the customer in the desk's hotel, for the stay of the step. */
async function createRequestedStay(step: DeskStep): Promise<string> {
  return createCustomerStay(step.api, step.desk, {
    customerId: step.customerId,
    status: StoredStatus.Requested,
    fromToday: step.fromToday,
    nights: WORK_NIGHTS,
  });
}

/** The receptionist answers the booking, checked 200. */
async function answerBooking(
  step: DeskStep,
  call: { bookingId: string; answer: DeskAnswer; reason?: string }
): Promise<void> {
  const response = await sendDeskAnswer(
    step.api,
    { token: step.desk.token, bookingId: call.bookingId, answer: call.answer },
    call.reason === undefined ? {} : { reason: call.reason }
  );
  await expectDeskAnswered(response);
}

const DESK_STEPS: Record<keyof DeskWork, (step: DeskStep) => Promise<void>> = {
  confirmed: async step =>
    answerBooking(step, { bookingId: await createRequestedStay(step), answer: DeskAnswer.Confirm }),
  rejected: async step =>
    answerBooking(step, {
      bookingId: await createRequestedStay(step),
      answer: DeskAnswer.Reject,
      reason: DESK_REJECTION_REASON,
    }),
  calls: async step =>
    answerBooking(step, {
      bookingId: await createRequestedStay(step),
      answer: DeskAnswer.RequestCall,
    }),
  created: async step => {
    const stay = buildHotelStay(step.desk.hotel, step.fromToday, WORK_NIGHTS);
    await createDeskBooking(
      step.api,
      step.desk.token,
      buildDeskCreateBody(step.desk.room.id, stay, { visitor: buildVisitor() })
    );
  },
  cancelledAfterConfirm: async step => {
    const bookingId = await createRequestedStay(step);
    await answerBooking(step, { bookingId, answer: DeskAnswer.Confirm });
    const cancelled = await sendDeskCancel(step.api, { token: step.desk.token, bookingId });
    expect(cancelled.status(), await cancelled.text()).toBe(HttpStatus.Ok);
  },
};

/** The receptionist of the desk does the work through the desk's own operations (events of today, by the receptionist). */
export async function createDeskWork(
  api: APIRequestContext,
  desk: FrontDesk,
  work: DeskWork & { customerId: string }
): Promise<void> {
  const { customerId, ...counts } = work;
  let slot = 0;
  for (const [kind, count] of Object.entries(counts) as [keyof DeskWork, number][])
    for (let done = 0; done < count; done++)
      await DESK_STEPS[kind]({
        api,
        desk,
        customerId,
        fromToday: WORK_FIRST_DAY + slot++ * WORK_SLOT_DAYS,
      });
}

/** A booking stored in the hotel's room (a visitor's, no account): its stay counted from the hotel's today, its state and how long ago it was made. */
export interface DayStay {
  fromToday: number;
  nights: number;
  status?: StoredStatus;
  createdDaysAgo?: number;
}

/** Stores a booking through test support for the stay; returns its id. Made now unless `createdDaysAgo` says when. */
export async function createDayStay(
  api: APIRequestContext,
  bookable: BookableRoom,
  stay: DayStay
): Promise<string> {
  return createTestBooking(api, bookable.room.id, {
    ...buildHotelStay(bookable.hotel, stay.fromToday, stay.nights),
    ...(stay.status === undefined ? {} : { status: stay.status }),
    ...(stay.status === StoredStatus.Rejected ? { rejectionReason: DESK_REJECTION_REASON } : {}),
    ...(stay.createdDaysAgo === undefined
      ? {}
      : { createdAt: buildInstantDaysAgo(stay.createdDaysAgo) }),
  });
}

/** The answer of a delete the test needs as setup: throws with the body unless 204. */
export async function deleteHotel(admin: Caller, hotelId: string): Promise<void> {
  const response = await admin.api.delete(`admin/hotels/${hotelId}`, {
    headers: buildOptionalBearer(admin.token),
  });
  if (!hasStatus(response, HttpStatus.NoContent))
    throw new Error(
      `DELETE /admin/hotels/{id} answered ${response.status()}: ${await response.text()}`
    );
}

/** The past stay the browser's hotels report is built from: a room at this price per night, this many nights, this many days before today, made this many days ago. */
const REPORT_NIGHT_PRICE = 1200;
export const REPORT_STAY_NIGHTS = 2;
const REPORT_STAY_FROM_TODAY = -4;
const REPORT_MADE_DAYS_AGO = 5;
const REPORT_PERIOD_START_DAYS = 7;
const REPORT_TODAY_START_DAYS = 2;
const EMPTY_PERIOD_STARTS_DAYS_AGO = -60;
const EMPTY_PERIOD_ENDS_DAYS_AGO = -50;

/** The revenue of that stay: what the hotels report shows for the hotel. */
export const REPORT_REVENUE = REPORT_NIGHT_PRICE * REPORT_STAY_NIGHTS;

/** The days (counted from today) of a period that holds that stay, in the browser's calendar, with a margin of a day on each side. */
export const REPORT_PERIOD_DAYS: [number, number] = [-REPORT_PERIOD_START_DAYS, -1];

/** A period that holds today and the day before: where the actions of a receptionist and the reviews of today fall. */
export const REPORT_TODAY_PERIOD_DAYS: [number, number] = [-REPORT_TODAY_START_DAYS, 0];

/** A period long before anything of the tests happened: its reports are empty. */
export const REPORT_EMPTY_PERIOD_DAYS: [number, number] = [
  EMPTY_PERIOD_STARTS_DAYS_AGO,
  EMPTY_PERIOD_ENDS_DAYS_AGO,
];

/** What the receptionist of a reported desk does today: its counts are the row the staff report shows. */
export const REPORT_DESK_WORK: Required<
  Pick<DeskWork, 'confirmed' | 'rejected' | 'calls' | 'created'>
> = {
  confirmed: 2,
  rejected: 1,
  calls: 1,
  created: 1,
};

/** A hotel with a room at `REPORT_NIGHT_PRICE` and one confirmed stay in the past (the hotel is named when the test needs its name). */
export async function createStayedHotel(
  admin: Caller,
  made: Made,
  name?: string
): Promise<BookableRoom> {
  const bookable = await createBookableRoom(admin, made, {
    hotel: name === undefined ? {} : { name },
    room: { pricePerNight: REPORT_NIGHT_PRICE },
  });
  await createDayStay(admin.api, bookable, {
    fromToday: REPORT_STAY_FROM_TODAY,
    nights: REPORT_STAY_NIGHTS,
    status: StoredStatus.Confirmed,
    createdDaysAgo: REPORT_MADE_DAYS_AGO,
  });
  return bookable;
}

/** The receptionist of the desk does `REPORT_DESK_WORK` today, for a customer made for it. */
export async function createReportedDeskWork(
  api: APIRequestContext,
  made: Made,
  desk: FrontDesk
): Promise<void> {
  const customer = await createNamedCustomer(api, made, { lastName: buildLetterToken() });
  await createDeskWork(api, desk, { customerId: customer.id, ...REPORT_DESK_WORK });
}
