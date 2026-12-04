// Each constraint of the rest of the data model refuses the row that breaks it (AC-3); the ones that must hold
// between concurrent requests are raced, so that only the database can make them pass.
import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import {
  BookingEventType,
  EmailCodePurpose,
  EmailDeliveryStatus,
  EmailKind,
  PhotoSize,
  UserStatus,
} from '../../src/core/db-schema.ts';
import { Role } from '../../src/core/security.ts';
import {
  buildStay,
  createUniqueEmail,
  findViolation,
  insertBooking,
  insertDelivery,
  insertEvent,
  insertHotel,
  insertNotification,
  insertReview,
  insertRoom,
  insertScene,
  insertUser,
  openTestDb,
  PgCode,
  runAtOnce,
} from '../support/db.ts';

const STAY = buildStay('2027-03-10', '2027-03-13');

/** A scene with a booking and the event of its creation: what a review, a notification or an e-mail hangs from. */
async function insertEventScene() {
  const db = openTestDb();
  const scene = await insertScene(db);
  const booking = await insertBooking(db, scene, { stay: STAY });
  const event = await insertEvent(db, scene, { booking_id: booking.id, stay: booking.stay });
  return { db, scene, booking, event };
}

describe('reviews', () => {
  it('B-01 AC-3: a second review of a booking is refused @BKG-REV-001', async () => {
    const { db, booking } = await insertEventScene();
    await insertReview(db, { booking_id: booking.id, rating: 5 });

    const violation = await findViolation(
      insertReview(db, { booking_id: booking.id, comment: 'Again.' })
    );

    expect(violation).toMatchObject({ code: PgCode.Unique, constraint: 'uq_reviews_booking' });
  });

  it('B-01 AC-3: two concurrent first reviews of a booking store one @BKG-REV-001', async () => {
    const { db, booking } = await insertEventScene();

    const write = () => insertReview(db, { booking_id: booking.id, rating: 4 });
    const { stored, refused } = await runAtOnce(db, [write, write]);

    expect({ stored, refused: refused.map(violation => violation.constraint) }).toEqual({
      stored: 1,
      refused: ['uq_reviews_booking'],
    });
  });

  it('B-01 AC-3: a review of neither a rating nor a comment is refused @BKG-REV-001', async () => {
    const { db, booking } = await insertEventScene();

    for (const comment of [null, '', '  ']) {
      const violation = await findViolation(insertReview(db, { booking_id: booking.id, comment }));

      expect(violation).toMatchObject({ code: PgCode.Check, constraint: 'ck_reviews_content' });
    }
  });

  it('B-01 AC-3: a review of a rating only and a review of a comment only are stored @BKG-REV-001', async () => {
    const { db, scene } = await insertEventScene();
    const other = await insertBooking(db, scene, { stay: buildStay('2027-04-10', '2027-04-12') });
    const third = await insertBooking(db, scene, { stay: buildStay('2027-05-10', '2027-05-12') });

    const rated = await insertReview(db, { booking_id: other.id, rating: 3 });
    const worded = await insertReview(db, { booking_id: third.id, comment: 'A quiet room.' });

    expect([rated, worded].map(({ rating, comment }) => ({ rating, comment }))).toEqual([
      { rating: 3, comment: null },
      { rating: null, comment: 'A quiet room.' },
    ]);
  });
});

describe('events, notifications and e-mails', () => {
  it('B-01 AC-3: an event of a booking that does not exist is refused @BKG-EVT-001', async () => {
    const { db, scene, booking } = await insertEventScene();

    const violation = await findViolation(
      insertEvent(db, scene, { booking_id: randomUUID(), stay: booking.stay })
    );

    expect(violation).toMatchObject({
      code: PgCode.ForeignKey,
      constraint: 'fk_booking_events_booking',
    });
  });

  it('B-01 AC-3: an event of a type outside the closed list is refused @BKG-EVT-001', async () => {
    const { db, scene, booking } = await insertEventScene();

    const violation = await findViolation(
      insertEvent(db, scene, {
        booking_id: booking.id,
        stay: booking.stay,
        type: 'BOOKING_DELETED' as unknown as BookingEventType,
      })
    );

    expect(violation).toMatchObject({ code: PgCode.Check, constraint: 'ck_booking_events_type' });
  });

  it('B-01 AC-3: a second notification of one event to one recipient is refused @BKG-NTF-001', async () => {
    const { db, scene, event } = await insertEventScene();
    await insertNotification(db, scene, event);

    expect(await findViolation(insertNotification(db, scene, event))).toMatchObject({
      code: PgCode.Unique,
      constraint: 'uq_notifications_event_recipient',
    });
  });

  it('B-01 AC-3: two concurrent notifications of one event to one recipient store one @BKG-NTF-001', async () => {
    const { db, scene, event } = await insertEventScene();

    const write = () => insertNotification(db, scene, event);
    const { stored, refused } = await runAtOnce(db, [write, write]);

    expect({ stored, refused: refused.map(violation => violation.constraint) }).toEqual({
      stored: 1,
      refused: ['uq_notifications_event_recipient'],
    });
  });

  it('B-01 AC-3: one event is notified to each of its recipients @BKG-NTF-001', async () => {
    const { db, scene, event } = await insertEventScene();
    const second = await insertUser(db, { role: Role.Receptionist });

    const first = await insertNotification(db, scene, event);
    const other = await insertNotification(db, { ...scene, receptionist: second }, event);

    expect([first.recipient_id, other.recipient_id]).toEqual([scene.receptionist.id, second.id]);
  });

  it('B-01 AC-3: a second e-mail of one event to one recipient is refused @BKG-NTF-001', async () => {
    const { db, scene, event } = await insertEventScene();
    const delivery = { event_id: event.id, recipient_id: scene.receptionist.id };
    await insertDelivery(db, delivery);

    expect(await findViolation(insertDelivery(db, delivery))).toMatchObject({
      code: PgCode.Unique,
      constraint: 'uq_email_deliveries_event_recipient',
    });
  });

  it('B-01 AC-3: two concurrent e-mails of one event to one recipient store one @BKG-NTF-001', async () => {
    const { db, scene, event } = await insertEventScene();

    const write = () =>
      insertDelivery(db, { event_id: event.id, recipient_id: scene.receptionist.id });
    const { stored, refused } = await runAtOnce(db, [write, write]);

    expect({ stored, refused: refused.map(violation => violation.constraint) }).toEqual({
      stored: 1,
      refused: ['uq_email_deliveries_event_recipient'],
    });
  });

  it('B-01 AC-3: an e-mail in a state outside the closed list is refused @BKG-NTF-001', async () => {
    const { db, scene, event } = await insertEventScene();

    const violation = await findViolation(
      insertDelivery(db, {
        event_id: event.id,
        recipient_id: scene.receptionist.id,
        status: 'LOST' as unknown as EmailDeliveryStatus,
      })
    );

    expect(violation.constraint).toBe('ck_email_deliveries_status');
  });
});

describe('accounts and staff', () => {
  it('B-01 AC-3: a second account of one e-mail in another letter case is refused @BKG-STAFF-001', async () => {
    const db = openTestDb();
    const email = createUniqueEmail();
    await insertUser(db, { email });

    const violation = await findViolation(insertUser(db, { email: email.toUpperCase() }));

    expect(violation).toMatchObject({ code: PgCode.Unique, constraint: 'uq_users_email' });
  });

  it('B-01 AC-3: two concurrent accounts of one e-mail in two letter cases store one @BKG-STAFF-001', async () => {
    const db = openTestDb();
    const email = createUniqueEmail();
    const writes = [email, email.toUpperCase()].map(
      address => () => insertUser(db, { email: address })
    );

    const { stored, refused } = await runAtOnce(db, writes);

    expect({ stored, refused: refused.map(violation => violation.constraint) }).toEqual({
      stored: 1,
      refused: ['uq_users_email'],
    });
  });

  it('B-01 AC-3: a role or a state outside the closed lists is refused @BKG-STAFF-001', async () => {
    const db = openTestDb();

    const role = await findViolation(insertUser(db, { role: 'GUEST' as unknown as Role }));
    const status = await findViolation(
      insertUser(db, { status: 'DELETED' as unknown as UserStatus })
    );

    expect([role.constraint, status.constraint]).toEqual(['ck_users_role', 'ck_users_status']);
  });

  it('B-01 AC-3: a receptionist is assigned to a hotel once @BKG-STAFF-001', async () => {
    const { db, scene } = await insertEventScene();
    const insertAssignment = () =>
      db
        .insertInto('hotel_receptionists')
        .values({ hotel_id: scene.hotel.id, user_id: scene.receptionist.id })
        .execute();
    await insertAssignment();

    expect(await findViolation(insertAssignment())).toMatchObject({
      code: PgCode.Unique,
      constraint: 'pk_hotel_receptionists',
    });
  });

  it('B-01 AC-3: one receptionist is assigned to two hotels @BKG-STAFF-001', async () => {
    const db = openTestDb();
    const receptionist = await insertUser(db, { role: Role.Receptionist });
    const hotels = [await insertHotel(db), await insertHotel(db)];

    await db
      .insertInto('hotel_receptionists')
      .values(hotels.map(hotel => ({ hotel_id: hotel.id, user_id: receptionist.id })))
      .execute();

    const rows = await db
      .selectFrom('hotel_receptionists')
      .select('hotel_id')
      .where('user_id', '=', receptionist.id)
      .execute();
    expect(rows.map(row => row.hotel_id).sort()).toEqual(hotels.map(hotel => hotel.id).sort());
  });

  it('B-01 AC-3: one code per user and purpose is kept, a new one replaces it @BKG-STAFF-001', async () => {
    const db = openTestDb();
    const user = await insertUser(db, { status: UserStatus.Invited });
    const insertCode = () =>
      db
        .insertInto('email_codes')
        .values({
          user_id: user.id,
          purpose: EmailCodePurpose.Invitation,
          email: user.email,
          code_hash: 'hash',
          sent_at: new Date('2027-03-01T10:00:00Z'),
        })
        .execute();
    await insertCode();

    expect((await findViolation(insertCode())).constraint).toBe('uq_email_codes_user_purpose');
  });
});

describe('hotels and rooms', () => {
  it('B-01 AC-3: stars outside 1 to 5 are refused @BKG-RES-003', async () => {
    const db = openTestDb();

    for (const stars of [0, 6]) {
      const violation = await findViolation(insertHotel(db, { stars }));

      expect(violation).toMatchObject({ code: PgCode.Check, constraint: 'ck_hotels_stars' });
    }
  });

  it('B-01 AC-3: a room of no price or of no rooms is refused @BKG-RES-003', async () => {
    const db = openTestDb();
    const hotel = await insertHotel(db);

    const price = await findViolation(insertRoom(db, hotel.id, { price_per_night: '0.00' }));
    const count = await findViolation(insertRoom(db, hotel.id, { rooms_count: 0 }));

    expect([price.constraint, count.constraint]).toEqual([
      'ck_rooms_price',
      'ck_rooms_rooms_count',
    ]);
  });

  it('B-01 AC-3: a hotel of one star and of five stars, a room of one room are stored @BKG-RES-003', async () => {
    const db = openTestDb();

    const lowest = await insertHotel(db, { stars: 1 });
    const highest = await insertHotel(db, { stars: 5 });
    const room = await insertRoom(db, lowest.id, { price_per_night: '0.01', rooms_count: 1 });

    expect([lowest.stars, highest.stars, room.price_per_night]).toEqual([1, 5, '0.01']);
  });
});

describe('photos', () => {
  it('B-01 AC-3: a photo of both a hotel and a room is refused @BKG-RES-003', async () => {
    const { db, scene } = await insertEventScene();

    const violation = await findViolation(
      db
        .insertInto('photos')
        .values({ hotel_id: scene.hotel.id, room_id: scene.room.id, content_type: 'image/webp' })
        .execute()
    );

    expect(violation).toMatchObject({ code: PgCode.Check, constraint: 'ck_photos_owner' });
  });

  it('B-01 AC-3: two photos of one hotel at one position are refused when the save ends @BKG-RES-003', async () => {
    const { db, scene } = await insertEventScene();

    const violation = await findViolation(
      db.transaction().execute(async trx => {
        for (let attempt = 0; attempt < 2; attempt++)
          await trx
            .insertInto('photos')
            .values({ hotel_id: scene.hotel.id, position: 0, content_type: 'image/webp' })
            .execute();
      })
    );

    expect(violation).toMatchObject({
      code: PgCode.Unique,
      constraint: 'uq_photos_hotel_position',
    });
  });

  it('B-01 AC-3: two photos of one room at one position are refused when the save ends @BKG-RES-003', async () => {
    const { db, scene } = await insertEventScene();

    const violation = await findViolation(
      db.transaction().execute(async trx => {
        for (let attempt = 0; attempt < 2; attempt++)
          await trx
            .insertInto('photos')
            .values({ room_id: scene.room.id, position: 0, content_type: 'image/webp' })
            .execute();
      })
    );

    expect(violation.constraint).toBe('uq_photos_room_position');
  });

  it('B-01 AC-3: the order of the photos can be swapped in one save @BKG-RES-003', async () => {
    const { db, scene } = await insertEventScene();
    const [first, second] = await db
      .insertInto('photos')
      .values(
        [0, 1].map(position => ({
          hotel_id: scene.hotel.id,
          position,
          content_type: 'image/webp',
        }))
      )
      .returning('id')
      .execute();

    await db.transaction().execute(async trx => {
      await trx.updateTable('photos').set({ position: 1 }).where('id', '=', first!.id).execute();
      await trx.updateTable('photos').set({ position: 0 }).where('id', '=', second!.id).execute();
    });

    const photos = await db
      .selectFrom('photos')
      .select(['id', 'position'])
      .where('hotel_id', '=', scene.hotel.id)
      .orderBy('position')
      .execute();
    expect(photos.map(photo => photo.id)).toEqual([second!.id, first!.id]);
  });

  it('B-01 AC-3: photos without a position are stored beside each other @BKG-RES-003', async () => {
    const { db, scene } = await insertEventScene();

    const rows = await db
      .insertInto('photos')
      .values([1, 2].map(() => ({ hotel_id: scene.hotel.id, content_type: 'image/webp' })))
      .returning('id')
      .execute();

    expect(rows).toHaveLength(2);
  });

  it('B-01 AC-3: a rendition of one size is kept once per photo and a size outside the list is refused @BKG-RES-003', async () => {
    const { db, scene } = await insertEventScene();
    const photo = await db
      .insertInto('photos')
      .values({ hotel_id: scene.hotel.id, position: 0, content_type: 'image/webp' })
      .returning('id')
      .executeTakeFirstOrThrow();
    const insertRendition = (size: PhotoSize) =>
      db
        .insertInto('photo_renditions')
        .values({ photo_id: photo.id, size, file_key: `photos/${photo.id}/${size}.webp`, bytes: 1 })
        .execute();
    await insertRendition(PhotoSize.Small);

    const again = await findViolation(insertRendition(PhotoSize.Small));
    const unknown = await findViolation(insertRendition('huge' as unknown as PhotoSize));

    expect([again.constraint, unknown.constraint]).toEqual([
      'pk_photo_renditions',
      'ck_photo_renditions_size',
    ]);
  });
});

describe('the mailer log of the test support', () => {
  it('B-01 AC-3: a sent e-mail of a kind outside the closed list is refused @BKG-NTF-001', async () => {
    const db = openTestDb();
    const insertSentEmail = (kind: EmailKind) =>
      db
        .insertInto('sent_emails')
        .values({ recipient: createUniqueEmail(), kind, subject: 'Subject', body: 'Body' })
        .execute();

    await insertSentEmail(EmailKind.Notification);
    const violation = await findViolation(insertSentEmail('NEWSLETTER' as unknown as EmailKind));

    expect(violation.constraint).toBe('ck_sent_emails_kind');
  });
});
