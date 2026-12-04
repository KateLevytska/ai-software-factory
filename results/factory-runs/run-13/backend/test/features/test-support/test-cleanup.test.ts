// B-03 AC-3, AC-4: POST /test/cleanup and POST /test/sweep — records removed for good, with what depends on them.
import { randomUUID } from 'node:crypto';
import { sql, type Kysely } from 'kysely';
import { describe, expect, it } from 'vitest';
import { EmailKind, UserStatus, type Database } from '../../../src/core/db-schema.ts';
import { Role } from '../../../src/core/security.ts';
import { MAX_IDS_PER_KIND } from '../../../src/features/test-support/schemas.ts';
import { SWEEP_BATCH } from '../../../src/features/test-support/service.ts';
import {
  bearer,
  createSignedInUser,
  createUser,
  readProblemFields,
  signIn,
  testApp,
} from '../../support/app.ts';
import {
  buildStay,
  insertBooking,
  insertDelivery,
  insertEvent,
  insertHotel,
  insertNotification,
  insertPhoto,
  insertReview,
  insertRoom,
  insertScene,
  insertUser,
  openTestDb,
  waitUntilBlockedOnRowLock,
} from '../../support/db.ts';

type App = Awaited<ReturnType<typeof testApp>>;
type Db = Kysely<Database>;

const post = (app: App, url: string, payload?: unknown) =>
  app.inject({
    method: 'POST',
    url,
    ...(payload === undefined ? {} : { payload: payload as object }),
  });

const sendCleanup = (app: App, payload: unknown) => post(app, '/test/cleanup', payload);
const sendSweep = (app: App) => post(app, '/test/sweep');

const NOTHING_REMOVED = { users: 0, hotels: 0, rooms: 0, bookings: 0, photos: 0, mapLinks: 0 };

/** The rows of one hotel's world a test made, by table: what a removal must take, or leave. */
interface Tree {
  readonly users: string[];
  readonly hotels: string[];
  readonly rooms: string[];
  readonly bookings: string[];
  readonly events: string[];
  readonly notifications: string[];
  readonly deliveries: string[];
  readonly reviews: string[];
  readonly photos: string[];
  readonly renditions: string[];
  readonly assignments: string[];
  readonly mails: string[];
}

/** The table and the column each part of a tree is found by. */
const TREE_COLUMNS: Record<keyof Tree, [table: string, column: string]> = {
  users: ['users', 'id'],
  hotels: ['hotels', 'id'],
  rooms: ['rooms', 'id'],
  bookings: ['bookings', 'id'],
  events: ['booking_events', 'id'],
  notifications: ['notifications', 'id'],
  deliveries: ['email_deliveries', 'id'],
  reviews: ['reviews', 'id'],
  photos: ['photos', 'id'],
  renditions: ['photo_renditions', 'photo_id'],
  assignments: ['hotel_receptionists', 'hotel_id'],
  mails: ['sent_emails', 'id'],
};

/** How many rows of each part of the tree are still in the database. */
async function countSurvivors(db: Db, tree: Tree): Promise<Record<keyof Tree, number>> {
  const counts = await Promise.all(
    (Object.keys(TREE_COLUMNS) as Array<keyof Tree>).map(async part => {
      const [table, column] = TREE_COLUMNS[part];
      const { rows } = await sql<{ n: string }>`
        SELECT count(*) AS n FROM ${sql.table(table)}
        WHERE ${sql.ref(column)} = any(${tree[part]}::uuid[])`.execute(db);
      return [part, Number(rows[0]?.n)] as const;
    })
  );
  return Object.fromEntries(counts) as Record<keyof Tree, number>;
}

/** How many rows of each part a tree has when nothing has been removed. */
const countParts = (tree: Tree): Record<keyof Tree, number> =>
  Object.fromEntries(
    (Object.keys(TREE_COLUMNS) as Array<keyof Tree>).map(part => [part, tree[part].length])
  ) as Record<keyof Tree, number>;

/** The same sizes with some parts brought to the count the test expects. */
const countPartsWith = (tree: Tree, changes: Partial<Record<keyof Tree, number>>) => ({
  ...countParts(tree),
  ...changes,
});

/**
 * A hotel with a room, a customer's booking of it with its event, its notification and e-mail to a
 * receptionist, a review, the e-mail the stub mailer wrote, and a photo each of the hotel, the room and the customer.
 */
async function insertTree(db: Db) {
  const scene = await insertScene(db);
  const booking = await insertBooking(db, scene, { stay: buildStay('2027-04-10', '2027-04-12') });
  const event = await insertEvent(db, scene, { booking_id: booking.id, stay: booking.stay });
  const notification = await insertNotification(db, scene, event);
  const delivery = await insertDelivery(db, {
    event_id: event.id,
    recipient_id: scene.receptionist.id,
  });
  const review = await insertReview(db, { booking_id: booking.id, rating: 4 });
  await db
    .insertInto('hotel_receptionists')
    .values({ hotel_id: scene.hotel.id, user_id: scene.receptionist.id })
    .execute();
  const hotelPhoto = await insertPhoto(db, { hotel_id: scene.hotel.id });
  const roomPhoto = await insertPhoto(db, { room_id: scene.room.id });
  const userPhoto = await insertPhoto(db);
  await db
    .updateTable('users')
    .set({ photo_id: userPhoto.id })
    .where('id', '=', scene.customer.id)
    .execute();
  const mail = await db
    .insertInto('sent_emails')
    .values({
      recipient: scene.customer.email.toUpperCase(),
      kind: EmailKind.Notification,
      subject: 'Your booking',
      body: 'Booked.',
      booking_id: booking.id,
    })
    .returning('id')
    .executeTakeFirstOrThrow();
  const ids: Tree = {
    users: [scene.customer.id, scene.receptionist.id],
    hotels: [scene.hotel.id],
    rooms: [scene.room.id],
    bookings: [booking.id],
    events: [event.id],
    notifications: [notification.id],
    deliveries: [delivery.id],
    reviews: [review.id],
    photos: [hotelPhoto.id, roomPhoto.id, userPhoto.id],
    renditions: [hotelPhoto.id, roomPhoto.id, userPhoto.id],
    assignments: [scene.hotel.id],
    mails: [mail.id],
  };
  return { scene, booking, hotelPhoto, roomPhoto, userPhoto, ids };
}

describe('POST /test/cleanup', () => {
  it('B-03 AC-3: a user is removed with their bookings, what hangs from them and their photo, and the rest stays', async () => {
    const app = await testApp();
    const db = openTestDb();
    const tree = await insertTree(db);
    const other = await insertTree(db);

    const response = await sendCleanup(app, { userIds: [tree.scene.customer.id] });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ ...NOTHING_REMOVED, users: 1, bookings: 1, photos: 1 });
    expect(await countSurvivors(db, tree.ids)).toEqual(
      countPartsWith(tree.ids, {
        users: 1,
        bookings: 0,
        events: 0,
        notifications: 0,
        deliveries: 0,
        reviews: 0,
        mails: 0,
        photos: 2,
        renditions: 2,
      })
    );
    expect(await countSurvivors(db, other.ids)).toEqual(countParts(other.ids));
  });

  it('B-03 AC-3: a receptionist is removed with the notifications and e-mails to them and their assignments, and their hotel and its bookings stay', async () => {
    const app = await testApp();
    const db = openTestDb();
    const tree = await insertTree(db);

    const response = await sendCleanup(app, { userIds: [tree.scene.receptionist.id] });

    expect(response.json()).toEqual({ ...NOTHING_REMOVED, users: 1 });
    expect(await countSurvivors(db, tree.ids)).toEqual(
      countPartsWith(tree.ids, { users: 1, notifications: 0, deliveries: 0, assignments: 0 })
    );
  });

  it('B-03 AC-3: the bookings a receptionist made for a customer go with the receptionist, and the customer stays', async () => {
    const app = await testApp();
    const db = openTestDb();
    const scene = await insertScene(db);
    const booking = await insertBooking(db, scene, {
      stay: buildStay('2027-04-10', '2027-04-12'),
      created_by: scene.receptionist.id,
    });

    const response = await sendCleanup(app, { userIds: [scene.receptionist.id] });

    expect(response.json()).toEqual({ ...NOTHING_REMOVED, users: 1, bookings: 1 });
    const survivors = await countSurvivors(db, {
      ...createEmptyTree(),
      users: [scene.customer.id],
      bookings: [booking.id],
    });
    expect(survivors).toMatchObject({ users: 1, bookings: 0 });
  });

  it('B-03 AC-3: a hotel is removed with its rooms, their bookings, the photos of both and its assignments', async () => {
    const app = await testApp();
    const db = openTestDb();
    const tree = await insertTree(db);

    const response = await sendCleanup(app, { hotelIds: [tree.scene.hotel.id] });

    expect(response.json()).toEqual({
      ...NOTHING_REMOVED,
      hotels: 1,
      rooms: 1,
      bookings: 1,
      photos: 2,
    });
    expect(await countSurvivors(db, tree.ids)).toEqual(
      countPartsWith(tree.ids, {
        hotels: 0,
        rooms: 0,
        bookings: 0,
        events: 0,
        notifications: 0,
        deliveries: 0,
        reviews: 0,
        mails: 0,
        assignments: 0,
        photos: 1,
        renditions: 1,
      })
    );
  });

  it('B-03 AC-3: a room is removed with its bookings and photos; its hotel stays', async () => {
    const app = await testApp();
    const db = openTestDb();
    const tree = await insertTree(db);

    const response = await sendCleanup(app, { roomIds: [tree.scene.room.id] });

    expect(response.json()).toEqual({ ...NOTHING_REMOVED, rooms: 1, bookings: 1, photos: 1 });
    expect(await countSurvivors(db, tree.ids)).toEqual(
      countPartsWith(tree.ids, {
        rooms: 0,
        bookings: 0,
        events: 0,
        notifications: 0,
        deliveries: 0,
        reviews: 0,
        mails: 0,
        photos: 2,
        renditions: 2,
      })
    );
  });

  it('B-03 AC-3: a booking is removed with its events, notifications, e-mails and review; the room and the people stay', async () => {
    const app = await testApp();
    const db = openTestDb();
    const tree = await insertTree(db);

    const response = await sendCleanup(app, { bookingIds: [tree.booking.id] });

    expect(response.json()).toEqual({ ...NOTHING_REMOVED, bookings: 1 });
    expect(await countSurvivors(db, tree.ids)).toEqual(
      countPartsWith(tree.ids, {
        bookings: 0,
        events: 0,
        notifications: 0,
        deliveries: 0,
        reviews: 0,
        mails: 0,
      })
    );
  });

  it('B-03 AC-3: a photo is removed with its renditions, and the user who had it has none', async () => {
    const app = await testApp();
    const db = openTestDb();
    const tree = await insertTree(db);

    const response = await sendCleanup(app, { photoIds: [tree.userPhoto.id] });

    expect(response.json()).toEqual({ ...NOTHING_REMOVED, photos: 1 });
    expect(await countSurvivors(db, tree.ids)).toEqual(
      countPartsWith(tree.ids, { photos: 2, renditions: 2 })
    );
    const customer = await db
      .selectFrom('users')
      .select('photo_id')
      .where('id', '=', tree.scene.customer.id)
      .executeTakeFirstOrThrow();
    expect(customer.photo_id).toBeNull();
  });

  it('B-03 AC-3: every kind named at once is removed once, and the answer counts what went', async () => {
    const app = await testApp();
    const db = openTestDb();
    const tree = await insertTree(db);

    const response = await sendCleanup(app, {
      userIds: tree.ids.users,
      hotelIds: tree.ids.hotels,
      roomIds: tree.ids.rooms,
      bookingIds: tree.ids.bookings,
      photoIds: tree.ids.photos,
      mapLinks: ['https://maps.app.goo.gl/none'],
    });

    expect(response.json()).toEqual({
      users: 2,
      hotels: 1,
      rooms: 1,
      bookings: 1,
      photos: 3,
      mapLinks: 0,
    });
    expect(Object.values(await countSurvivors(db, tree.ids)).every(count => count === 0)).toBe(
      true
    );
  });

  it('B-03 AC-3: unknown ids and an empty request remove nothing', async () => {
    const app = await testApp();
    const db = openTestDb();
    const tree = await insertTree(db);

    const unknown = await sendCleanup(app, {
      userIds: [randomUUID()],
      hotelIds: [randomUUID()],
      roomIds: [randomUUID()],
      bookingIds: [randomUUID()],
      photoIds: [randomUUID()],
    });
    const empty = await sendCleanup(app, {});

    expect(unknown.json()).toEqual(NOTHING_REMOVED);
    expect(empty.json()).toEqual(NOTHING_REMOVED);
    expect(await countSurvivors(db, tree.ids)).toEqual(countParts(tree.ids));
  });

  it('B-03 AC-3: a deleted user can no longer sign in, and their session ends', async () => {
    const app = await testApp();
    const user = await createSignedInUser(app, Role.Customer);
    expect((await signIn(app, user)).statusCode).toBe(200);

    const response = await sendCleanup(app, { userIds: [user.id] });

    expect(response.json()).toEqual({ ...NOTHING_REMOVED, users: 1 });
    expect((await signIn(app, user)).statusCode).toBe(401);
    const staleSession = await app.inject({
      method: 'POST',
      url: '/auth/sign-out',
      headers: bearer(user.session),
    });
    expect(staleSession.statusCode).toBe(401);
  });

  it.each([
    ['an id that is not an id', { userIds: ['not-an-id'] }, 'userIds'],
    ['an id of another form', { hotelIds: [`urn:uuid:${randomUUID()}`] }, 'hotelIds'],
    ['an id that is a number', { roomIds: [7] }, 'roomIds'],
    ['a blank map link', { mapLinks: ['  '] }, 'mapLinks'],
    ['an object where a list is expected', { bookingIds: { id: randomUUID() } }, 'bookingIds'],
    ['an unknown property', { users: [randomUUID()] }, 'users'],
  ])('B-03 AC-3: %s is a 422 at its field', async (_case, payload, field) => {
    const app = await testApp();

    const response = await sendCleanup(app, payload);

    expect(response.statusCode).toBe(422);
    expect(readProblemFields(response)).toEqual([expect.stringContaining(field)]);
  });

  it('B-03 AC-3: a list longer than a test would ever name is a 422', async () => {
    const app = await testApp();

    const response = await sendCleanup(app, {
      photoIds: Array.from({ length: MAX_IDS_PER_KIND + 1 }, () => randomUUID()),
    });

    expect(response.statusCode).toBe(422);
    expect(readProblemFields(response)).toEqual(['photoIds']);
  });

  it('B-03 AC-3: the routes exist only with test support', async () => {
    const app = await testApp({ enableTestSupport: false });

    expect((await sendCleanup(app, {})).statusCode).toBe(404);
    expect((await sendSweep(app)).statusCode).toBe(404);
  });

  it('B-03 AC-3: four removals of the same records at once remove each record once, none answers 500', async () => {
    const app = await testApp();
    const db = openTestDb();
    const tree = await insertTree(db);
    const body = { userIds: tree.ids.users, hotelIds: tree.ids.hotels, photoIds: tree.ids.photos };

    const answers = await Promise.all(Array.from({ length: 4 }, () => sendCleanup(app, body)));

    expect(answers.map(answer => answer.statusCode)).toEqual([200, 200, 200, 200]);
    const removed = answers.map(answer => answer.json<typeof NOTHING_REMOVED>());
    const sumRemoved = (kind: keyof typeof NOTHING_REMOVED) =>
      removed.reduce((sum, count) => sum + count[kind], 0);
    expect([
      sumRemoved('users'),
      sumRemoved('hotels'),
      sumRemoved('rooms'),
      sumRemoved('bookings'),
      sumRemoved('photos'),
    ]).toEqual([2, 1, 1, 1, 3]);
    expect(Object.values(await countSurvivors(db, tree.ids)).every(count => count === 0)).toBe(
      true
    );
  });

  it('B-03 AC-3: a booking that is being made while its room is removed is removed with it, never left hanging', async () => {
    const app = await testApp();
    const db = openTestDb();
    const tree = await insertTree(db);

    // The booking is written but not yet committed: it holds its room. The removal must wait for it.
    const late = await db.transaction().execute(async trx => {
      const booking = await insertBooking(trx, tree.scene, {
        stay: buildStay('2027-05-01', '2027-05-03'),
      });
      const removal = sendCleanup(app, { hotelIds: tree.ids.hotels });
      await waitUntilBlockedOnRowLock(db);
      return { booking, removal };
    });
    const response = await late.removal;

    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({ hotels: 1, rooms: 1, bookings: 2 });
    const survivors = await countSurvivors(db, {
      ...createEmptyTree(),
      bookings: [late.booking.id],
    });
    expect(survivors.bookings).toBe(0);
  });
});

/** A tree with nothing in it: a test fills the parts it looks at. */
const createEmptyTree = (): Tree => ({
  users: [],
  hotels: [],
  rooms: [],
  bookings: [],
  events: [],
  notifications: [],
  deliveries: [],
  reviews: [],
  photos: [],
  renditions: [],
  assignments: [],
  mails: [],
});

/** The e-mail a marked user has: the domain the sweep takes. */
const createMarkedEmail = (name: string): string => `${name}-${randomUUID()}@qa.example.com`;

describe('POST /test/sweep', () => {
  it('B-03 AC-4: removes the users of qa.example.com and the hotels and rooms named “QA …” with what depends on them, and leaves the rest', async () => {
    const app = await testApp();
    const db = openTestDb();
    await sendSweep(app);
    // Marked: two users (the domain in any case), a hotel with a room, a booking and a photo; a room in an unmarked hotel.
    const markedUsers = [
      await insertUser(db, { email: createMarkedEmail('qa') }),
      await insertUser(db, {
        email: createMarkedEmail('QA.Mixed').replace('qa.example.com', 'QA.Example.COM'),
      }),
    ];
    const marked = await insertTree(db);
    const plainHotel = await insertHotel(db, { name: `Grand Hotel ${randomUUID()}` });
    const markedRoom = await insertRoom(db, plainHotel.id, { name: `QA Suite ${randomUUID()}` });
    const plainRoom = await insertRoom(db, plainHotel.id, { name: `Plain room ${randomUUID()}` });
    const guest = await insertUser(db);
    const bookingInMarkedRoom = await insertBooking(
      db,
      { room: markedRoom, customer: guest },
      { stay: buildStay('2027-06-01', '2027-06-03') }
    );
    // Not marked: names that only look like the mark, and users whose e-mail only looks like the domain.
    const lookalikeHotels = await Promise.all(
      [`QAHotel ${randomUUID()}`, `Grand QA Hotel ${randomUUID()}`, `qa hotel ${randomUUID()}`].map(
        name => insertHotel(db, { name })
      )
    );
    const lookalikeUsers = await Promise.all(
      [
        `x-${randomUUID()}@evilqa.example.com`,
        `x-${randomUUID()}@qa.example.com.evil.test`,
        `qa.example.com-${randomUUID()}@example.test`,
      ].map(email => insertUser(db, { email }))
    );
    const unmarked = await insertTree(db);
    await db
      .updateTable('hotels')
      .set({ name: `Plain ${randomUUID()}` })
      .where('id', '=', unmarked.scene.hotel.id)
      .execute();
    await db
      .updateTable('rooms')
      .set({ name: `Plain ${randomUUID()}` })
      .where('id', '=', unmarked.scene.room.id)
      .execute();

    const response = await sendSweep(app);

    expect(response.statusCode).toBe(200);
    // The marked hotel's room and the marked room of the plain hotel; each room's booking, the hotel's photos.
    expect(response.json()).toEqual({
      users: 2,
      hotels: 1,
      rooms: 2,
      bookings: 2,
      photos: 2,
      mapLinks: 0,
    });
    expect(
      await countSurvivors(db, {
        ...createEmptyTree(),
        users: markedUsers.map(user => user.id),
        hotels: marked.ids.hotels,
        rooms: [...marked.ids.rooms, markedRoom.id],
        bookings: [...marked.ids.bookings, bookingInMarkedRoom.id],
      })
    ).toMatchObject({ users: 0, hotels: 0, rooms: 0, bookings: 0 });
    expect(await countSurvivors(db, marked.ids)).toEqual(
      countPartsWith(marked.ids, {
        users: 2,
        hotels: 0,
        rooms: 0,
        bookings: 0,
        events: 0,
        notifications: 0,
        deliveries: 0,
        reviews: 0,
        mails: 0,
        assignments: 0,
        photos: 1,
        renditions: 1,
      })
    );
    expect(await countSurvivors(db, unmarked.ids)).toEqual(countParts(unmarked.ids));
    expect(
      await countSurvivors(db, {
        ...createEmptyTree(),
        users: [guest.id, ...lookalikeUsers.map(user => user.id)],
        hotels: [plainHotel.id, ...lookalikeHotels.map(hotel => hotel.id)],
        rooms: [plainRoom.id],
      })
    ).toMatchObject({ users: 4, hotels: 4, rooms: 1 });
  });

  it('B-03 AC-4: a second sweep finds nothing', async () => {
    const app = await testApp();
    const db = openTestDb();
    await insertUser(db, { email: createMarkedEmail('qa') });
    await sendSweep(app);

    const second = await sendSweep(app);

    expect(second.json()).toEqual(NOTHING_REMOVED);
  });

  it('B-03 AC-4: more marked users than one batch takes are all removed', async () => {
    const app = await testApp();
    const db = openTestDb();
    await sendSweep(app);
    const count = SWEEP_BATCH + 5;
    const users = await db
      .insertInto('users')
      .values(
        Array.from({ length: count }, () => ({
          email: createMarkedEmail('batch'),
          role: Role.Customer,
          status: UserStatus.Active,
          password_hash: null,
        }))
      )
      .returning('id')
      .execute();

    const response = await sendSweep(app);

    expect(response.json()).toEqual({ ...NOTHING_REMOVED, users: count });
    expect(
      await countSurvivors(db, { ...createEmptyTree(), users: users.map(user => user.id) })
    ).toMatchObject({
      users: 0,
    });
  });

  it('B-03 AC-4: a user removed by the sweep can no longer sign in', async () => {
    const app = await testApp();
    await sendSweep(app);
    const user = await createUser(app, { role: Role.Customer });
    expect(user.email).toMatch(/@qa\.example\.com$/);

    await sendSweep(app);

    expect((await signIn(app, user)).statusCode).toBe(401);
  });

  it('B-03 AC-4: three sweeps at once remove each marked record once, none answers 500', async () => {
    const app = await testApp();
    const db = openTestDb();
    await sendSweep(app);
    const marked = await insertTree(db);
    const users = await Promise.all(
      Array.from({ length: 3 }, () => insertUser(db, { email: createMarkedEmail('race') }))
    );

    const answers = await Promise.all([sendSweep(app), sendSweep(app), sendSweep(app)]);

    expect(answers.map(answer => answer.statusCode)).toEqual([200, 200, 200]);
    const removed = answers.map(answer => answer.json<typeof NOTHING_REMOVED>());
    const sumRemoved = (kind: keyof typeof NOTHING_REMOVED) =>
      removed.reduce((sum, count) => sum + count[kind], 0);
    expect([
      sumRemoved('users'),
      sumRemoved('hotels'),
      sumRemoved('rooms'),
      sumRemoved('bookings'),
      sumRemoved('photos'),
    ]).toEqual([users.length, 1, 1, 1, 2]);
    const survivors = await countSurvivors(db, {
      ...marked.ids,
      users: users.map(user => user.id),
    });
    expect(survivors).toMatchObject({ users: 0, hotels: 0, rooms: 0, bookings: 0, photos: 1 });
  });
});
