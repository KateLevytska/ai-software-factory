import { sql, type Insertable, type Selectable } from 'kysely';
import { UserStatus, type Database } from '../../core/db-schema.ts';
import type { Executor } from '../../core/db.ts';
import type { PageWindow } from '../../core/page.ts';
import { Role } from '../../core/security.ts';

export type NewUser = Insertable<Database['users']>;

export function insertUser(db: Executor, user: NewUser): Promise<Selectable<Database['users']>> {
  return db.insertInto('users').values(user).returningAll().executeTakeFirstOrThrow();
}

/**
 * The ids of these hotels that exist. Each is locked against deletion until the transaction ends,
 * so an assignment made afterwards never meets a hotel that went away in between.
 */
export async function lockExistingHotels(db: Executor, hotelIds: string[]): Promise<string[]> {
  const rows = await db
    .selectFrom('hotels')
    .select('id')
    .where('id', 'in', hotelIds)
    .where('deleted_at', 'is', null)
    .forShare()
    .execute();
  return rows.map(row => row.id);
}

export async function insertHotelAssignments(
  db: Executor,
  userId: string,
  hotelIds: string[]
): Promise<void> {
  await db
    .insertInto('hotel_receptionists')
    .values(hotelIds.map(hotelId => ({ hotel_id: hotelId, user_id: userId })))
    .execute();
}

/** Forgets every address's failed sign-ins, and with them its lock. */
export async function deleteSignInFailures(db: Executor): Promise<void> {
  await db.deleteFrom('sign_in_failures').execute();
}

/** The records a removal starts from, by id. */
export interface Removal {
  readonly userIds: readonly string[];
  readonly hotelIds: readonly string[];
  readonly roomIds: readonly string[];
  readonly bookingIds: readonly string[];
  readonly photoIds: readonly string[];
}

/** What marks a record as test data (`POST /test/sweep`) and how many of each kind one batch takes. */
export interface TestMarks {
  readonly emailDomain: string;
  readonly namePrefix: string;
  readonly limit: number;
}

type Ids = readonly string[];

/** The tables a removal reaches by their own id: those with an `id` column. */
type IdTable = {
  [Table in keyof Database]: Database[Table] extends { id: unknown } ? Table : never;
}[keyof Database];

/** A list of ids as one bound array: an empty list matches nothing, and its size never meets the parameter limit. */
const matchAny = (ids: Ids) => sql<string>`any(${ids}::uuid[])`;

/** The marked users, hotels and rooms: one batch of each kind, to be removed with what depends on them. */
export async function findTestRecords(db: Executor, marks: TestMarks): Promise<Removal> {
  const emailEnd = `%@${marks.emailDomain}`;
  const [users, hotels, rooms] = await Promise.all([
    db
      .selectFrom('users')
      .select('id')
      .where(sql<boolean>`lower(email) like ${emailEnd}`)
      .limit(marks.limit)
      .execute(),
    db
      .selectFrom('hotels')
      .select('id')
      .where(sql<boolean>`starts_with(name, ${marks.namePrefix})`)
      .limit(marks.limit)
      .execute(),
    db
      .selectFrom('rooms')
      .select('id')
      .where(sql<boolean>`starts_with(name, ${marks.namePrefix})`)
      .limit(marks.limit)
      .execute(),
  ]);
  return {
    userIds: users.map(row => row.id),
    hotelIds: hotels.map(row => row.id),
    roomIds: rooms.map(row => row.id),
    bookingIds: [],
    photoIds: [],
  };
}

/** Locks these rows until the transaction ends, in id order: a removal waits for a write that holds them, and none slips in after. */
export async function lockRows(db: Executor, table: IdTable, ids: Ids): Promise<void> {
  await db
    .selectFrom(table)
    .select('id')
    .where('id', '=', matchAny(ids))
    .orderBy('id')
    .forUpdate()
    .execute();
}

/** The named rooms and every room of the named hotels. */
export async function listRoomIds(
  db: Executor,
  scope: Pick<Removal, 'roomIds' | 'hotelIds'>
): Promise<string[]> {
  const rows = await db
    .selectFrom('rooms')
    .select('id')
    .where(row =>
      row.or([
        row('id', '=', matchAny(scope.roomIds)),
        row('hotel_id', '=', matchAny(scope.hotelIds)),
      ])
    )
    .execute();
  return rows.map(row => row.id);
}

/** The named bookings, those of the rooms and those the users own or made for others. */
export async function listBookingIds(
  db: Executor,
  scope: Pick<Removal, 'bookingIds' | 'roomIds' | 'userIds'>
): Promise<string[]> {
  const rows = await db
    .selectFrom('bookings')
    .select('id')
    .where(row =>
      row.or([
        row('id', '=', matchAny(scope.bookingIds)),
        row('room_id', '=', matchAny(scope.roomIds)),
        row('owner_id', '=', matchAny(scope.userIds)),
        row('created_by', '=', matchAny(scope.userIds)),
      ])
    )
    .execute();
  return rows.map(row => row.id);
}

/** The events of these bookings and hotels, and those these users caused. */
export async function listEventIds(
  db: Executor,
  scope: Pick<Removal, 'bookingIds' | 'hotelIds' | 'userIds'>
): Promise<string[]> {
  const rows = await db
    .selectFrom('booking_events')
    .select('id')
    .where(row =>
      row.or([
        row('booking_id', '=', matchAny(scope.bookingIds)),
        row('hotel_id', '=', matchAny(scope.hotelIds)),
        row('actor_id', '=', matchAny(scope.userIds)),
      ])
    )
    .execute();
  return rows.map(row => row.id);
}

/** The named photos, those of the hotels and rooms, and the one each user has. */
export async function listPhotoIds(
  db: Executor,
  scope: Pick<Removal, 'photoIds' | 'hotelIds' | 'roomIds' | 'userIds'>
): Promise<string[]> {
  const rows = await db
    .selectFrom('photos')
    .select('id')
    .where(row =>
      row.or([
        row('id', '=', matchAny(scope.photoIds)),
        row('hotel_id', '=', matchAny(scope.hotelIds)),
        row('room_id', '=', matchAny(scope.roomIds)),
        row(
          'id',
          'in',
          row.selectFrom('users').select('photo_id').where('id', '=', matchAny(scope.userIds))
        ),
      ])
    )
    .execute();
  return rows.map(row => row.id);
}

/** The keys of the files of these photos' renditions: their rows go with the photos, the files must be removed by key. */
export async function listRenditionKeys(db: Executor, photoIds: Ids): Promise<string[]> {
  const rows = await db
    .selectFrom('photo_renditions')
    .select('file_key')
    .where('photo_id', '=', matchAny(photoIds))
    .execute();
  return rows.map(row => row.file_key);
}

/** The e-mails of these users, lower-cased: the stub mailer's log is read by them. */
export async function listUserEmails(db: Executor, userIds: Ids): Promise<string[]> {
  const rows = await db
    .selectFrom('users')
    .select(sql<string>`lower(email)`.as('email'))
    .where('id', '=', matchAny(userIds))
    .execute();
  return rows.map(row => row.email);
}

/** Removes the rows with these ids; how many there were. */
export async function deleteByIds(db: Executor, table: IdTable, ids: Ids): Promise<number> {
  const result = await db.deleteFrom(table).where('id', '=', matchAny(ids)).executeTakeFirst();
  return Number(result.numDeletedRows);
}

export async function deleteDeliveries(
  db: Executor,
  scope: { readonly eventIds: Ids; readonly userIds: Ids }
): Promise<void> {
  await db
    .deleteFrom('email_deliveries')
    .where(row =>
      row.or([
        row('event_id', '=', matchAny(scope.eventIds)),
        row('recipient_id', '=', matchAny(scope.userIds)),
      ])
    )
    .execute();
}

export async function deleteNotifications(
  db: Executor,
  scope: { readonly eventIds: Ids; readonly userIds: Ids; readonly bookingIds: Ids }
): Promise<void> {
  await db
    .deleteFrom('notifications')
    .where(row =>
      row.or([
        row('event_id', '=', matchAny(scope.eventIds)),
        row('recipient_id', '=', matchAny(scope.userIds)),
        row('booking_id', '=', matchAny(scope.bookingIds)),
      ])
    )
    .execute();
}

export async function deleteReviews(db: Executor, bookingIds: Ids): Promise<void> {
  await db.deleteFrom('reviews').where('booking_id', '=', matchAny(bookingIds)).execute();
}

/** The log of the stub mailer: what was written to these addresses or about these bookings. */
export async function deleteSentEmails(
  db: Executor,
  scope: { readonly emails: readonly string[]; readonly bookingIds: Ids }
): Promise<void> {
  await db
    .deleteFrom('sent_emails')
    .where(row =>
      row.or([
        row(sql<string>`lower(recipient)`, '=', sql<string>`any(${scope.emails}::text[])`),
        row('booking_id', '=', matchAny(scope.bookingIds)),
      ])
    )
    .execute();
}

/** The assignments of receptionists to hotels, from either side. */
export async function deleteAssignments(
  db: Executor,
  scope: Pick<Removal, 'userIds' | 'hotelIds'>
): Promise<void> {
  await db
    .deleteFrom('hotel_receptionists')
    .where(row =>
      row.or([
        row('user_id', '=', matchAny(scope.userIds)),
        row('hotel_id', '=', matchAny(scope.hotelIds)),
      ])
    )
    .execute();
}

/** A user who stays no longer has a photo that is removed. */
export async function clearPhotoReferences(db: Executor, photoIds: Ids): Promise<void> {
  await db
    .updateTable('users')
    .set({ photo_id: null })
    .where('photo_id', '=', matchAny(photoIds))
    .execute();
}

/** The e-mails written to an address, whatever its letter case, newest first; ties by id keep a page stable. */
export function listSentEmails(
  db: Executor,
  recipient: string,
  window: PageWindow
): Promise<Selectable<Database['sent_emails']>[]> {
  return db
    .selectFrom('sent_emails')
    .selectAll()
    .where(sql<string>`lower(recipient)`, '=', recipient.toLowerCase())
    .orderBy('created_at', 'desc')
    .orderBy('id', 'desc')
    .limit(window.limit)
    .offset(window.offset)
    .execute();
}

export async function countSentEmails(db: Executor, recipient: string): Promise<number> {
  const row = await db
    .selectFrom('sent_emails')
    .select(sql<string>`count(*)`.as('total'))
    .where(sql<string>`lower(recipient)`, '=', recipient.toLowerCase())
    .executeTakeFirstOrThrow();
  return Number(row.total);
}

/** Whether the customer exists, held against deletion until the transaction ends. */
export async function lockCustomer(db: Executor, userId: string): Promise<boolean> {
  const row = await db
    .selectFrom('users')
    .select('id')
    .where('id', '=', userId)
    .where('role', '=', Role.Customer)
    .forShare()
    .executeTakeFirst();
  return row !== undefined;
}

/**
 * The staff member a visitor's booking is made by: a receptionist of the hotel, else the oldest active
 * admin (the contract of the test booking names none). `undefined` when the product has neither.
 * The row is locked `FOR SHARE` until the transaction ends: the removal of a test's staff (`POST
 * /test/cleanup`) waits for the booking, and a member removed before is skipped, so the booking's
 * `created_by` never names a user who is gone (`fk_bookings_created_by`, 23503).
 */
export async function findStaffForHotel(
  db: Executor,
  hotelId: string
): Promise<string | undefined> {
  const row = await db
    .selectFrom('users')
    .select('id')
    .where('status', '=', UserStatus.Active)
    .where(eb =>
      eb.or([
        eb('role', '=', Role.Admin),
        eb(
          'id',
          'in',
          eb.selectFrom('hotel_receptionists').select('user_id').where('hotel_id', '=', hotelId)
        ),
      ])
    )
    // 'RECEPTIONIST' sorts after 'ADMIN': descending puts the hotel's own receptionist first.
    .orderBy('role', 'desc')
    .orderBy('created_at')
    .orderBy('id')
    .forShare()
    .executeTakeFirst();
  return row?.id;
}
