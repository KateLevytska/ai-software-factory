// The test database and the rows tests insert directly: every test creates its own rows with unique
// values, so tests never depend on each other or count what others made (BE-TEST-05).
import { randomUUID } from 'node:crypto';
import { sql, type Insertable, type Kysely } from 'kysely';
import { onTestFinished } from 'vitest';
import { testDatabaseUrl } from '../../src/core/config.ts';
import { createDb, type Executor } from '../../src/core/db.ts';
import {
  BookingEventType,
  EmailDeliveryStatus,
  PhotoSize,
  StoredBookingStatus,
  UserStatus,
  type Database,
} from '../../src/core/db-schema.ts';
import { Role } from '../../src/core/security.ts';

type Row<Table extends keyof Database> = Insertable<Database[Table]>;

/** PostgreSQL's codes of the violations the schema's constraints raise (BE-ERR-04). */
export enum PgCode {
  NotNull = '23502',
  ForeignKey = '23503',
  Unique = '23505',
  Check = '23514',
  Exclusion = '23P01',
  LockNotAvailable = '55P03',
  /** Not a constraint: PostgreSQL aborts one of two writers that wait for each other's row. */
  Deadlock = '40P01',
}

/** What a refused write carries: the code of the violation and the named constraint. */
export interface Violation {
  readonly code?: string;
  readonly constraint?: string;
}

export function openTestDb(): Kysely<Database> {
  const db = createDb(testDatabaseUrl());
  onTestFinished(() => db.destroy());
  return db;
}

/** The violation a write is refused with; a write that is accepted fails the test. */
export async function findViolation(write: PromiseLike<unknown>): Promise<Violation> {
  try {
    await write;
  } catch (error) {
    return error as Violation;
  }
  throw new Error('the database accepted a write that a constraint must refuse');
}

/** Holds `count` connections of the pool open at the same moment, so that each is idle and ready afterwards. */
async function openConnections(db: Kysely<Database>, count: number): Promise<void> {
  let acquired = 0;
  let allAcquired: () => void = () => undefined;
  const everyoneHasOne = new Promise<void>(resolve => (allAcquired = resolve));
  await Promise.all(
    Array.from({ length: count }, () =>
      db.connection().execute(async connection => {
        await sql`SELECT 1`.execute(connection);
        if (++acquired === count) allAcquired();
        await everyoneHasOne;
      })
    )
  );
}

/**
 * Sends the writes at the same moment, each on a connection that is already open (none waits to
 * connect while another runs): how many were stored and how the others were refused. Whichever
 * reaches the database first, the constraint decides, so the outcome never depends on timing.
 */
export async function runAtOnce(
  db: Kysely<Database>,
  writes: Array<() => PromiseLike<unknown>>
): Promise<{ stored: number; refused: Violation[] }> {
  await openConnections(db, writes.length);
  const outcomes = await Promise.allSettled(writes.map(write => write()));
  const refused = outcomes.flatMap(outcome =>
    outcome.status === 'rejected' ? [outcome.reason as Violation] : []
  );
  return { stored: outcomes.length - refused.length, refused };
}

/** A range of dates `[from, to)`: the check-out day is not part of the stay. */
export const buildStay = (from: string, to: string): string => `[${from},${to})`;

export const createUniqueEmail = (): string => `user-${randomUUID()}@example.test`;

export function insertUser(db: Executor, overrides: Partial<Row<'users'>> = {}) {
  return db
    .insertInto('users')
    .values({
      email: createUniqueEmail(),
      role: Role.Customer,
      status: UserStatus.Active,
      password_hash: null,
      ...overrides,
    })
    .returningAll()
    .executeTakeFirstOrThrow();
}

export function insertHotel(db: Executor, overrides: Partial<Row<'hotels'>> = {}) {
  return db
    .insertInto('hotels')
    .values({
      name: `QA Hotel ${randomUUID()}`,
      city: 'Lviv',
      country: 'Ukraine',
      stars: 4,
      description: 'A hotel of a test.',
      time_zone: 'Europe/Kyiv',
      check_in_time: '14:00',
      map_link: 'https://maps.example.test/hotel',
      latitude: 49.84,
      longitude: 24.03,
      ...overrides,
    })
    .returningAll()
    .executeTakeFirstOrThrow();
}

export function insertRoom(db: Executor, hotelId: string, overrides: Partial<Row<'rooms'>> = {}) {
  return db
    .insertInto('rooms')
    .values({
      hotel_id: hotelId,
      name: `QA Room ${randomUUID()}`,
      category: 'DOUBLE',
      rooms_count: 1,
      capacity: 2,
      area: 24.5,
      price_per_night: '100.00',
      ...overrides,
    })
    .returningAll()
    .executeTakeFirstOrThrow();
}

/** A photo of a hotel, of a room or of nobody (a user's), with one rendition: its file key is made up, no file exists. */
export async function insertPhoto(
  db: Executor,
  owner: { hotel_id?: string; room_id?: string; position?: number } = {}
) {
  const photo = await db
    .insertInto('photos')
    .values({
      content_type: 'image/webp',
      ...(owner.hotel_id || owner.room_id ? { position: 0 } : {}),
      ...owner,
    })
    .returningAll()
    .executeTakeFirstOrThrow();
  await db
    .insertInto('photo_renditions')
    .values({ photo_id: photo.id, size: PhotoSize.Small, file_key: `photos/${photo.id}`, bytes: 1 })
    .execute();
  return photo;
}

/**
 * Returns when a statement of the database waits for a row another transaction holds: a write that must
 * wait for a lock stands at it, whatever the order the real requests would reach the database in.
 */
export async function waitUntilBlockedOnRowLock(db: Kysely<Database>): Promise<void> {
  for (let poll = 0; poll < MAX_LOCK_POLLS; poll++) {
    const { rows } = await sql<{ waiting: string }>`
      SELECT count(*) AS waiting FROM pg_locks WHERE locktype = 'transactionid' AND NOT granted`.execute(
      db
    );
    if (Number(rows[0]?.waiting) > 0) return;
  }
  throw new Error('no statement ever waited for a row lock');
}

/** How often a test asks the database whether a statement waits: it is a few polls away. */
const MAX_LOCK_POLLS = 100_000;

/** A customer who can book, and a room of a hotel to book: what almost every table of the schema hangs from. */
export async function insertScene(db: Executor) {
  const hotel = await insertHotel(db);
  const room = await insertRoom(db, hotel.id);
  const customer = await insertUser(db);
  const receptionist = await insertUser(db, { role: Role.Receptionist });
  return { hotel, room, customer, receptionist };
}

type Scene = Awaited<ReturnType<typeof insertScene>>;

/**
 * The instant of the rows tests insert: the product's time is a value the service takes from its clock,
 * the database has no default for it, and a test never reads the wall clock (BE-TEST-06).
 */
const TEST_INSTANT = new Date('2027-03-01T10:00:00Z');

/** An event of a booking the scene's customer made (BKG-EVT-001). */
export function insertEvent(
  db: Executor,
  scene: Pick<Scene, 'hotel' | 'customer'>,
  values: Partial<Row<'booking_events'>> & { booking_id: string; stay: string }
) {
  return db
    .insertInto('booking_events')
    .values({
      type: BookingEventType.Created,
      hotel_id: scene.hotel.id,
      actor_id: scene.customer.id,
      occurred_at: TEST_INSTANT,
      next_attempt_at: TEST_INSTANT,
      ...values,
    })
    .returningAll()
    .executeTakeFirstOrThrow();
}

type EventRow = Awaited<ReturnType<typeof insertEvent>>;

/** The notification of an event to the scene's receptionist (BKG-NTF-001). */
export function insertNotification(
  db: Executor,
  scene: Pick<Scene, 'hotel' | 'receptionist'>,
  event: Pick<EventRow, 'id' | 'booking_id' | 'stay'>
) {
  return db
    .insertInto('notifications')
    .values({
      event_id: event.id,
      recipient_id: scene.receptionist.id,
      type: BookingEventType.Created,
      booking_id: event.booking_id,
      hotel_name: scene.hotel.name,
      stay: event.stay,
      created_at: TEST_INSTANT,
    })
    .returningAll()
    .executeTakeFirstOrThrow();
}

/** The e-mail of an event to a recipient, waiting to be sent unless the values say otherwise (BKG-NTF-001). */
export function insertDelivery(
  db: Executor,
  values: Partial<Row<'email_deliveries'>> & { event_id: string; recipient_id: string }
) {
  return db
    .insertInto('email_deliveries')
    .values({ status: EmailDeliveryStatus.Pending, ...values })
    .returningAll()
    .executeTakeFirstOrThrow();
}

/** The review of a booking (BKG-REV-001); the values say its rating and comment. */
export function insertReview(
  db: Executor,
  values: Partial<Row<'reviews'>> & { booking_id: string }
) {
  return db
    .insertInto('reviews')
    .values({ created_at: TEST_INSTANT, ...values })
    .returningAll()
    .executeTakeFirstOrThrow();
}

/** A booking of the scene's room by its customer, a requested one unless the overrides say otherwise. */
export function insertBooking(
  db: Executor,
  scene: Pick<Scene, 'room' | 'customer'>,
  values: Pick<Row<'bookings'>, 'stay'> & Partial<Row<'bookings'>>
) {
  return db
    .insertInto('bookings')
    .values({
      room_id: scene.room.id,
      guests: 2,
      status: StoredBookingStatus.Requested,
      price_per_night: '100.00',
      price: '300.00',
      owner_id: scene.customer.id,
      created_by: scene.customer.id,
      created_at: TEST_INSTANT,
      ...values,
    })
    .returningAll()
    .executeTakeFirstOrThrow();
}
