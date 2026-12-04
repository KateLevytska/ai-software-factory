// B-22 (UC-13, UC-14, UC-18): the worker turns each stored booking event into notifications and e-mails
// for its recipients, once each, with retries (BKG-EVT-001, BKG-NTF-001).
import { describe, expect, it } from 'vitest';
import { BookingEventType, StoredBookingStatus } from '../../../src/core/db-schema.ts';
import { TODAY, testApp } from '../../support/app.ts';
import {
  buildBookingBody,
  buildStayAfter,
  cancelBookingAs,
  createCustomer,
  PHONE,
  getBooking,
  postBooking,
  putBooking,
} from '../../support/bookings.ts';
import { addDays } from '../../support/stays.ts';
import { insertHotel, insertRoom, openTestDb } from '../../support/db.ts';
import {
  buildDeskBookingBody,
  createReceptionist,
  getDeskBooking,
  postAnswer,
  postDeskBooking,
  putDeskBooking,
} from '../../support/desk.ts';
import {
  listNotificationMails,
  postDeliveryFailure,
  readNotifications,
  seedNotificationScene,
  runWorker,
} from '../../support/notifications.ts';

describe('the worker: events become notifications and e-mails', () => {
  it('B-22 AC-1: a customer’s new booking tells each receptionist of its hotel once, and nobody else, and each can open it at the desk @BKG-NTF-001 @BKG-DESK-001', async () => {
    const app = await testApp();
    const scene = await seedNotificationScene(app);
    const second = await createReceptionist(app, [scene.hotel.id]);
    const elsewhere = await createReceptionist(app, [(await insertHotel(openTestDb())).id]);

    await runWorker(app);
    await runWorker(app);

    for (const receptionist of [scene.receptionist, second]) {
      const [notification, ...rest] = await readNotifications(app, receptionist.headers);
      expect(rest).toEqual([]);
      expect(notification).toMatchObject({
        type: BookingEventType.Created,
        bookingId: scene.booking.id,
        hotelName: scene.hotel.name,
        checkIn: scene.stay.from,
        checkOut: scene.stay.to,
        reason: null,
        read: false,
      });
      expect(await listNotificationMails(app, receptionist.email)).toHaveLength(1);
      expect((await getDeskBooking(app, receptionist.headers, scene.booking.id)).statusCode).toBe(
        200
      );
    }
    expect(await readNotifications(app, scene.customer.headers)).toEqual([]);
    expect(await listNotificationMails(app, scene.customer.email)).toEqual([]);
    expect(await readNotifications(app, elsewhere.headers)).toEqual([]);
    expect(await listNotificationMails(app, elsewhere.email)).toEqual([]);
  });

  it('B-22 AC-1: a change and a cancellation by the customer each tell the receptionist @BKG-NTF-001', async () => {
    const app = await testApp();
    const scene = await seedNotificationScene(app);
    const moved = buildStayAfter(TODAY, 10, 12);
    const changed = await putBooking(app, scene.customer.headers, {
      bookingId: scene.booking.id,
      body: buildBookingBody(scene.room, moved),
    });
    expect(changed.statusCode).toBe(200);
    await cancelBookingAs(app, scene.customer.headers, scene.booking.id);

    await runWorker(app);

    const types = (await readNotifications(app, scene.receptionist.headers)).map(item => item.type);
    expect(types.sort()).toEqual(
      [BookingEventType.Cancelled, BookingEventType.Changed, BookingEventType.Created].sort()
    );
    expect(await listNotificationMails(app, scene.receptionist.email)).toHaveLength(3);
  });

  it('B-22 AC-1: a receptionist assigned to the hotel after the change is told, the one assigned before is not @BKG-NTF-001', async () => {
    const app = await testApp();
    const scene = await seedNotificationScene(app);
    const other = await insertHotel(openTestDb());
    const otherRoom = await insertRoom(openTestDb(), other.id);
    const there = await createReceptionist(app, [other.id]);
    const moved = await putBooking(app, scene.customer.headers, {
      bookingId: scene.booking.id,
      body: buildBookingBody(otherRoom, scene.stay),
    });
    expect(moved.statusCode).toBe(200);

    await runWorker(app);

    const types = (await readNotifications(app, there.headers)).map(item => item.type);
    expect(types).toEqual([BookingEventType.Changed]);
    expect((await getDeskBooking(app, there.headers, scene.booking.id)).statusCode).toBe(200);
  });

  it('B-22 AC-2: a receptionist’s answers tell the customer, with the reason of a rejection, and no receptionist @BKG-NTF-001', async () => {
    const app = await testApp();
    const scene = await seedNotificationScene(app);
    await runWorker(app);
    const reason = 'The hotel is closed for repairs.';
    const answers = [{ answer: 'request-call' }, { answer: 'reject', body: { reason } }];
    for (const answer of answers)
      expect(
        (
          await postAnswer(app, scene.receptionist.headers, {
            bookingId: scene.booking.id,
            ...answer,
          })
        ).statusCode
      ).toBe(200);

    await runWorker(app);

    const items = await readNotifications(app, scene.customer.headers);
    expect(items.map(item => item.type).sort()).toEqual(
      [BookingEventType.CallRequested, BookingEventType.Rejected].sort()
    );
    expect(items.find(item => item.type === BookingEventType.Rejected)?.reason).toBe(reason);
    const mails = await listNotificationMails(app, scene.customer.email);
    expect(mails).toHaveLength(2);
    expect(mails.some(mail => mail.text.includes(reason))).toBe(true);
    // The receptionist keeps only the notification of the customer's request.
    expect(await readNotifications(app, scene.receptionist.headers)).toHaveLength(1);
    expect(await listNotificationMails(app, scene.receptionist.email)).toHaveLength(1);
  });

  it('B-22 AC-2: a receptionist’s change of a customer’s booking tells the customer once and no receptionist @BKG-NTF-001', async () => {
    const app = await testApp();
    const scene = await seedNotificationScene(app);
    await postAnswer(app, scene.receptionist.headers, {
      bookingId: scene.booking.id,
      answer: 'confirm',
    });
    await runWorker(app);
    const moved = await putDeskBooking(app, scene.receptionist.headers, {
      bookingId: scene.booking.id,
      body: buildDeskBookingBody(scene.room, buildStayAfter(TODAY, 10, 12)),
    });
    expect(moved.statusCode).toBe(200);

    await runWorker(app);

    const items = await readNotifications(app, scene.customer.headers);
    expect(items.map(item => item.type).sort()).toEqual(
      [BookingEventType.Changed, BookingEventType.Confirmed].sort()
    );
    expect(items.find(item => item.type === BookingEventType.Changed)).toMatchObject({
      checkIn: addDays(TODAY, 10),
      checkOut: addDays(TODAY, 12),
    });
    expect(await listNotificationMails(app, scene.customer.email)).toHaveLength(2);
    // The receptionist keeps only the notification of the customer's request.
    expect(await readNotifications(app, scene.receptionist.headers)).toHaveLength(1);
    expect(await listNotificationMails(app, scene.receptionist.email)).toHaveLength(1);
  });

  it('B-22 AC-2: a confirmation, and a booking the desk makes for a customer, tell the customer; a visitor’s booking tells nobody @BKG-NTF-001', async () => {
    const app = await testApp();
    const scene = await seedNotificationScene(app);
    await postAnswer(app, scene.receptionist.headers, {
      bookingId: scene.booking.id,
      answer: 'confirm',
    });
    const room = await insertRoom(openTestDb(), scene.hotel.id);
    const forCustomer = await postDeskBooking(
      app,
      scene.receptionist.headers,
      buildDeskBookingBody(room, buildStayAfter(TODAY, 20, 22), {
        email: scene.customer.email,
      })
    );
    expect(forCustomer.statusCode).toBe(201);
    const visitorRoom = await insertRoom(openTestDb(), scene.hotel.id);
    const forVisitor = await postDeskBooking(
      app,
      scene.receptionist.headers,
      buildDeskBookingBody(visitorRoom, buildStayAfter(TODAY, 20, 22), {
        visitor: { firstName: 'Ivan', lastName: 'Petrenko', phone: '+380501112233' },
      })
    );
    expect(forVisitor.statusCode).toBe(201);
    const visitorBookingId = forVisitor.json<{ id: string }>().id;

    await runWorker(app);

    const types = (await readNotifications(app, scene.customer.headers)).map(item => item.type);
    expect(types.sort()).toEqual([BookingEventType.Confirmed, BookingEventType.Created].sort());
    expect(await listNotificationMails(app, scene.customer.email)).toHaveLength(2);
    const receptionistItems = await readNotifications(app, scene.receptionist.headers);
    expect(receptionistItems.map(item => item.bookingId)).not.toContain(visitorBookingId);
    expect(await listNotificationMails(app, scene.receptionist.email)).toHaveLength(1);
  });

  it('B-22 AC-3: a failing delivery is retried; the booking stays and there is one notification and one e-mail @BKG-EVT-001', async () => {
    const app = await testApp();
    const scene = await seedNotificationScene(app);
    await runWorker(app);
    const failure = await postDeliveryFailure(app, { email: scene.customer.email, times: 2 });
    expect(failure.statusCode).toBe(204);
    await postAnswer(app, scene.receptionist.headers, {
      bookingId: scene.booking.id,
      answer: 'confirm',
    });

    await runWorker(app);
    expect(await listNotificationMails(app, scene.customer.email)).toHaveLength(0);
    await runWorker(app);
    expect(await listNotificationMails(app, scene.customer.email)).toHaveLength(0);
    await runWorker(app);
    await runWorker(app);

    expect(await readNotifications(app, scene.customer.headers)).toHaveLength(1);
    expect(await listNotificationMails(app, scene.customer.email)).toHaveLength(1);
    const stored = await getBooking(app, scene.customer.headers, scene.booking.id);
    expect(stored.json<{ status: string }>().status).toBe(StoredBookingStatus.Confirmed);
  });

  it('B-22 AC-3: two workers at once make one notification and one e-mail per event and recipient @BKG-EVT-001', async () => {
    const app = await testApp();
    const scene = await seedNotificationScene(app);

    await Promise.all([runWorker(app), runWorker(app), runWorker(app)]);
    await runWorker(app);

    expect(await readNotifications(app, scene.receptionist.headers)).toHaveLength(1);
    expect(await listNotificationMails(app, scene.receptionist.email)).toHaveLength(1);
  });

  it('B-22 AC-4: a booking answered 409 or 422 gives no notification and no e-mail @BKG-EVT-001', async () => {
    const app = await testApp();
    const scene = await seedNotificationScene(app);
    await runWorker(app);
    const rival = await createCustomer(app, { phone: PHONE });
    const overlapping = await postBooking(
      app,
      rival.headers,
      buildBookingBody(scene.room, scene.stay)
    );
    const backwards = await postBooking(
      app,
      scene.customer.headers,
      buildBookingBody(scene.room, { from: scene.stay.to, to: scene.stay.from })
    );
    expect([overlapping.statusCode, backwards.statusCode]).toContain(409);
    expect(backwards.statusCode).toBe(422);

    await runWorker(app);

    expect(await readNotifications(app, scene.receptionist.headers)).toHaveLength(1);
    expect(await listNotificationMails(app, scene.receptionist.email)).toHaveLength(1);
  });
});
