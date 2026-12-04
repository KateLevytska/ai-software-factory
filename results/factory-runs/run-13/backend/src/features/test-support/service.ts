// Test support (registered only with ENABLE_TEST_SUPPORT): what black-box tests need to start from.
import { randomBytes, randomUUID } from 'node:crypto';
import { deriveBookingStatus } from '../../core/booking-state.ts';
import { insertBooking } from '../../core/booking-rows.ts';
import { StoredBookingStatus, UserStatus } from '../../core/db-schema.ts';
import type { Executor } from '../../core/db.ts';
import type { Deps } from '../../core/deps.ts';
import { buildFieldViolation, NotFound, RuleViolation } from '../../core/errors.ts';
import { findLiveHotel } from '../../core/hotel-rows.ts';
import { isUuid } from '../../core/ids.ts';
import { buildMoney } from '../../core/money.ts';
import { parseHttpUrl } from '../../core/map-links.ts';
import { loadPage, readPageRequest } from '../../core/page.ts';
import { hashPassword } from '../../core/passwords.ts';
import { lockBookableRoom } from '../../core/room-rows.ts';
import { RuleId } from '../../core/rule-id.ts';
import { Role } from '../../core/security.ts';
import {
  buildStayRange,
  checkNights,
  checkPartyFits,
  computeStayPrice,
  countNights,
} from '../../core/stay.ts';
import { runTransaction } from '../../core/transactions.ts';
import { openSession } from '../auth/service.ts';
import {
  clearPhotoReferences,
  countSentEmails,
  deleteAssignments,
  deleteByIds,
  deleteDeliveries,
  deleteNotifications,
  deleteReviews,
  deleteSentEmails,
  deleteSignInFailures,
  findStaffForHotel,
  findTestRecords,
  insertHotelAssignments,
  insertUser,
  listBookingIds,
  listEventIds,
  listPhotoIds,
  listRenditionKeys,
  listRoomIds,
  listSentEmails,
  listUserEmails,
  lockCustomer,
  lockExistingHotels,
  lockRows,
  type NewUser,
  type Removal,
} from './repository.ts';
import type {
  TestBooking,
  TestBookingCreate,
  TestCleanup,
  TestClock,
  TestEmailPage,
  TestEmailsQuery,
  TestDeliveryFailure,
  TestMapLink,
  TestRemoved,
  TestUser,
  TestUserCreate,
  Visitor,
} from './schemas.ts';

/** The e-mails of the users a test makes: the mark by which they are told from real ones. */
const TEST_EMAIL_DOMAIN = 'qa.example.com';
/** The names of the hotels and rooms a test makes start with it: the sweep removes what has it. */
const TEST_NAME_PREFIX = 'QA ';
/** How many users, hotels and rooms one transaction of the sweep takes: a sweep of many is many short ones. */
export const SWEEP_BATCH = 100;
const DEFAULT_FIRST_NAME = 'QA';
const DEFAULT_LAST_NAME = 'User';
const PASSWORD_RANDOM_BYTES = 6;

/** A password of BKG-AUTH-003 — a lowercase and an uppercase letter, a digit, a special character. */
const createTestPassword = (): string =>
  `Qa7#${randomBytes(PASSWORD_RANDOM_BYTES).toString('hex')}`;

/** The row of a user a test asks for: what the request leaves out is a default (a unique e-mail, the QA names). */
function buildUserRow(input: TestUserCreate, passwordHash: string, now: Date): NewUser {
  return {
    email: input.email ?? `qa-${randomUUID()}@${TEST_EMAIL_DOMAIN}`,
    password_hash: passwordHash,
    role: input.role,
    status: input.status ?? UserStatus.Active,
    first_name: input.firstName ?? DEFAULT_FIRST_NAME,
    last_name: input.lastName ?? DEFAULT_LAST_NAME,
    phone: input.phone ?? null,
    email_confirmed_at: (input.emailConfirmed ?? true) ? now : null,
  };
}

/** A 422 that names its field, as the contract asks (`errors`). */
const createHotelIdsViolation = (message: string): RuleViolation =>
  new RuleViolation(message, undefined, [{ field: 'hotelIds', message }]);

/** Assigns the receptionist to these hotels; a hotel that does not exist is a 422, and none can vanish meanwhile. */
async function saveHotelAssignments(
  db: Executor,
  userId: string,
  hotelIds: string[]
): Promise<void> {
  if (!hotelIds.length) return;
  if ((await lockExistingHotels(db, hotelIds)).length !== hotelIds.length)
    throw createHotelIdsViolation('A hotel of hotelIds does not exist.');
  await insertHotelAssignments(db, userId, hotelIds);
}

/** A user of any role and state with a known password, signed in when they may sign in. */
export async function createTestUser(deps: Deps, input: TestUserCreate): Promise<TestUser> {
  const hotelIds = input.hotelIds ?? [];
  if (hotelIds.length && input.role !== Role.Receptionist)
    throw createHotelIdsViolation('Only a receptionist is assigned to hotels.');
  const password = createTestPassword();
  const row = buildUserRow(input, await hashPassword(password), deps.clock.realNow());
  return runTransaction(deps.db, async trx => {
    const user = await insertUser(trx, row);
    await saveHotelAssignments(trx, user.id, hotelIds);
    const mayBeSignedIn = user.status === UserStatus.Active && user.email_confirmed_at !== null;
    const session = mayBeSignedIn ? await openSession(trx, deps, user) : undefined;
    return { id: user.id, email: user.email, password, ...(session ? { session } : {}) };
  });
}

export function resetSignInLockouts(deps: Deps): Promise<void> {
  return deleteSignInFailures(deps.db);
}

/** A 422 at the field `now`, as the contract asks. */
const createNowViolation = (message: string): RuleViolation =>
  new RuleViolation(message, undefined, [{ field: 'now', message }]);

/** Sets the product's now (B-03 AC-1); the answer is the instant in UTC. */
export function setTestClock(deps: Deps, input: TestClock): TestClock {
  const at = new Date(input.now);
  // A leap second ("23:59:60Z") is a date-time to the schema and no instant to JavaScript.
  if (Number.isNaN(at.getTime())) throw createNowViolation('now is not an instant.');
  deps.clock.setNow(at);
  return { now: at.toISOString() };
}

export function resetTestClock(deps: Deps): void {
  deps.clock.reset();
}

/**
 * Removes the named records and everything that depends on them, children first, and counts what went.
 * The named users, hotels and rooms are locked first, in the same order everywhere: a write that holds
 * one finishes before the removal looks for what depends on it, and no booking is added afterwards.
 */
async function removeRecords(db: Executor, named: Removal): Promise<Removed> {
  const { userIds, hotelIds } = named;
  await lockRows(db, 'users', userIds);
  await lockRows(db, 'hotels', hotelIds);
  const roomIds = await listRoomIds(db, named);
  await lockRows(db, 'rooms', roomIds);
  const bookingIds = await listBookingIds(db, { ...named, roomIds });
  const eventIds = await listEventIds(db, { bookingIds, hotelIds, userIds });
  const photoIds = await listPhotoIds(db, { ...named, roomIds });
  const emails = await listUserEmails(db, userIds);
  const fileKeys = await listRenditionKeys(db, photoIds);

  await deleteDeliveries(db, { eventIds, userIds });
  await deleteNotifications(db, { eventIds, userIds, bookingIds });
  await deleteByIds(db, 'booking_events', eventIds);
  await deleteReviews(db, bookingIds);
  await deleteSentEmails(db, { emails, bookingIds });
  const bookings = await deleteByIds(db, 'bookings', bookingIds);
  await deleteAssignments(db, named);
  await clearPhotoReferences(db, photoIds);
  const users = await deleteByIds(db, 'users', userIds);
  const photos = await deleteByIds(db, 'photos', photoIds);
  const rooms = await deleteByIds(db, 'rooms', roomIds);
  const hotels = await deleteByIds(db, 'hotels', hotelIds);
  return { counts: { users, hotels, rooms, bookings, photos }, fileKeys };
}

/** What a removal of rows took: the count of each kind (the map links are not rows), and the keys of the files of the photos that went. */
interface Removed {
  readonly counts: Omit<TestRemoved, 'mapLinks'>;
  readonly fileKeys: readonly string[];
}

/** One transaction of removal; the files of the removed photos go after it commits, so none is lost with its row kept. */
async function removeBatch(deps: Deps, named: Removal): Promise<Removed['counts']> {
  const removed = await runTransaction(deps.db, trx => removeRecords(trx, named));
  await Promise.all(removed.fileKeys.map(key => deps.files.remove(key)));
  return removed.counts;
}

export async function removeNamedRecords(deps: Deps, input: TestCleanup): Promise<TestRemoved> {
  const counts = await removeBatch(deps, {
    userIds: input.userIds ?? [],
    hotelIds: input.hotelIds ?? [],
    roomIds: input.roomIds ?? [],
    bookingIds: input.bookingIds ?? [],
    photoIds: input.photoIds ?? [],
  });
  return { ...counts, mapLinks: deps.mapLinks.remove(input.mapLinks ?? []) };
}

const addRemoved = (total: TestRemoved, batch: Removed['counts']): TestRemoved => ({
  users: total.users + batch.users,
  hotels: total.hotels + batch.hotels,
  rooms: total.rooms + batch.rooms,
  bookings: total.bookings + batch.bookings,
  photos: total.photos + batch.photos,
  mapLinks: total.mapLinks,
});

const hasRecords = (batch: Removal): boolean =>
  Boolean(batch.userIds.length || batch.hotelIds.length || batch.roomIds.length);

/** Removes everything marked as test data, a batch of each kind in its own transaction; unmarked data stays (B-03 AC-4). */
export async function removeMarkedRecords(deps: Deps): Promise<TestRemoved> {
  const marks = {
    emailDomain: TEST_EMAIL_DOMAIN,
    namePrefix: TEST_NAME_PREFIX,
    limit: SWEEP_BATCH,
  };
  let removed: TestRemoved = { users: 0, hotels: 0, rooms: 0, bookings: 0, photos: 0, mapLinks: 0 };
  let batch = await findTestRecords(deps.db, marks);
  while (hasRecords(batch)) {
    const current = batch;
    removed = addRemoved(removed, await removeBatch(deps, current));
    batch = await findTestRecords(deps.db, marks);
  }
  // The links a test registered are test data, all of them: nothing else registers one.
  return { ...removed, mapLinks: deps.mapLinks.removeAll() };
}

/** The next deliveries of notifications to the address fail `times` times (the worker retries them). */
export function failTestDeliveries(deps: Deps, input: TestDeliveryFailure): void {
  deps.deliveryFailures.failNext(input.email, input.times);
}

/** Says where a short map link leads (DEF-FORM-02); a link or a target that is no http(s) address is a 422 at its field. */
export function registerTestMapLink(deps: Deps, input: TestMapLink): void {
  for (const field of ['link', 'target'] as const)
    if (!parseHttpUrl(input[field]))
      throw new RuleViolation(`${field} is not a web address.`, undefined, [
        { field, message: `${field} is not a web address.` },
      ]);
  deps.mapLinks.register(input.link, input.target);
}

/** The e-mails the stub mailer wrote to an address, newest first, in a page of the contract's ListSize. */
export function listTestEmails(deps: Deps, query: TestEmailsQuery): Promise<TestEmailPage> {
  return loadPage(readPageRequest(query), {
    list: async window =>
      (await listSentEmails(deps.db, query.to, window)).map(row => ({
        id: row.id,
        to: row.recipient,
        kind: row.kind,
        subject: row.subject,
        text: row.body,
        ...(row.code ? { code: row.code } : {}),
        ...(row.booking_id ? { bookingId: row.booking_id } : {}),
        createdAt: row.created_at.toISOString(),
      })),
    count: () => countSentEmails(deps.db, query.to),
  });
}

const NO_SUCH_ROOM = 'There is no room with this id.';
const ONE_GUEST_KIND = 'A booking is for exactly one of a customer (customerId) and a visitor.';
const NO_SUCH_CUSTOMER = 'There is no customer with this id.';
const NO_STAFF =
  'A visitor is booked by staff: the hotel has no receptionist and the product has no admin.';
const NOT_AN_INSTANT = 'createdAt is not an instant.';
const NEEDS_REASON = 'A rejected booking has the reason of its rejection.';

/** The booking's own guest: a customer with an account, who is also who made it. */
async function readCustomerColumns(db: Executor, customerId: string) {
  if (!isUuid(customerId) || !(await lockCustomer(db, customerId)))
    throw buildFieldViolation('customerId', NO_SUCH_CUSTOMER);
  return { owner_id: customerId, created_by: customerId };
}

/** A visitor has no account: a staff member of the hotel made the booking. */
async function readVisitorColumns(db: Executor, visitor: Visitor, hotelId: string) {
  const staffId = await findStaffForHotel(db, hotelId);
  if (!staffId) throw buildFieldViolation('visitor', NO_STAFF);
  return {
    owner_id: null,
    created_by: staffId,
    visitor_first_name: visitor.firstName,
    visitor_last_name: visitor.lastName,
    visitor_phone: visitor.phone,
  };
}

/** The instant the booking was made: the product's now unless the test says another. */
function readCreatedAt(input: TestBookingCreate, deps: Deps): Date {
  const createdAt = input.createdAt ? new Date(input.createdAt) : deps.clock.now();
  // A leap second ("23:59:60Z") is a date-time to the schema and no instant to JavaScript.
  if (Number.isNaN(createdAt.getTime())) throw buildFieldViolation('createdAt', NOT_AN_INSTANT);
  return createdAt;
}

/**
 * A booking of any dates and stored state, with no event (BKG-EVT-001 is the real use cases'). BKG-INV-001
 * (the exclusion constraint answers a 409) and the capacity hold; the period rules of a new booking do not,
 * so a stay that ended can be made.
 */
export async function createTestBooking(
  deps: Deps,
  input: TestBookingCreate
): Promise<TestBooking> {
  checkNights(input.checkIn, input.checkOut);
  if (Boolean(input.customerId) === Boolean(input.visitor))
    throw buildFieldViolation('customerId', ONE_GUEST_KIND);
  if (input.status === StoredBookingStatus.Rejected && !input.rejectionReason)
    throw buildFieldViolation('rejectionReason', NEEDS_REASON, RuleId.BkgLc001);
  const createdAt = readCreatedAt(input, deps);
  return runTransaction(deps.db, async trx => {
    const room = isUuid(input.roomId) ? await lockBookableRoom(trx, input.roomId) : undefined;
    const hotel = room ? await findLiveHotel(trx, room.hotel_id) : undefined;
    if (!room || !hotel) throw new NotFound(NO_SUCH_ROOM);
    checkPartyFits(room.capacity, input.guests);
    const guest = input.visitor
      ? await readVisitorColumns(trx, input.visitor, hotel.id)
      : await readCustomerColumns(trx, input.customerId ?? '');
    const price = computeStayPrice(
      room.price_per_night,
      countNights(input.checkIn, input.checkOut)
    );
    const id = await insertBooking(trx, {
      room_id: room.id,
      stay: buildStayRange(input.checkIn, input.checkOut),
      guests: input.guests,
      status: input.status,
      price_per_night: room.price_per_night,
      price,
      rejection_reason: input.rejectionReason ?? null,
      created_at: createdAt,
      ...guest,
    });
    const shown = deriveBookingStatus(
      { status: input.status, checkIn: input.checkIn, checkOut: input.checkOut },
      hotel,
      deps.clock
    );
    return { id, status: shown, price: buildMoney(price) };
  });
}
