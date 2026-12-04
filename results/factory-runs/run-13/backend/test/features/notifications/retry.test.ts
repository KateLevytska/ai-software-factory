// B-22 AC-3 (BKG-EVT-001): an event whose consumer fails leaves the booking alone and is taken again later.
import { randomUUID } from 'node:crypto';
import { sql } from 'kysely';
import { describe, expect, it, onTestFinished } from 'vitest';
import { testApp, TODAY } from '../../support/app.ts';
import {
  bookRoomAs,
  buildBookingBody,
  buildStayAfter,
  createCustomer,
  getBooking,
  PHONE,
} from '../../support/bookings.ts';
import { insertHotel, insertRoom, openTestDb } from '../../support/db.ts';
import { createReceptionist } from '../../support/desk.ts';
import {
  listNotificationMails,
  postDeliveryFailure,
  readNotifications,
  runWorker,
  seedNotificationScene,
} from '../../support/notifications.ts';

/** Makes the database refuse every notification of the hotel's name; the returned function ends it (a test's end does too). */
async function failNotificationsOf(hotelName: string): Promise<() => Promise<void>> {
  const db = openTestDb();
  const suffix = randomUUID().replaceAll('-', '');
  const refuse = `refuse_${suffix}`;
  await sql`
    CREATE FUNCTION ${sql.id(refuse)}() RETURNS trigger LANGUAGE plpgsql AS $$
    BEGIN
      IF NEW.hotel_name = ${sql.lit(hotelName)} THEN RAISE EXCEPTION 'refused on request'; END IF;
      RETURN NEW;
    END $$`.execute(db);
  await sql`
    CREATE TRIGGER ${sql.id(`tr_${suffix}`)} BEFORE INSERT ON notifications
    FOR EACH ROW EXECUTE FUNCTION ${sql.id(refuse)}()`.execute(db);
  const stop = async (): Promise<void> => {
    await sql`DROP TRIGGER IF EXISTS ${sql.id(`tr_${suffix}`)} ON notifications`.execute(db);
    await sql`DROP FUNCTION IF EXISTS ${sql.id(refuse)}()`.execute(db);
  };
  onTestFinished(stop);
  return stop;
}

describe('the worker: an event whose consumer fails', () => {
  it('B-22 AC-3: leaves the booking saved, waits, and makes its notification when it is due again @BKG-EVT-001', async () => {
    const app = await testApp();
    const db = openTestDb();
    const name = `QA Failing ${randomUUID()}`;
    const hotel = await insertHotel(db, { name });
    const room = await insertRoom(db, hotel.id);
    const receptionist = await createReceptionist(app, [hotel.id]);
    const customer = await createCustomer(app, { phone: PHONE });
    const booking = await bookRoomAs(
      app,
      customer.headers,
      buildBookingBody(room, buildStayAfter(TODAY, 5, 8))
    );
    const stopFailing = await failNotificationsOf(name);

    const failures: unknown[] = [];

    await runWorker(app, failures);

    // The cause is reported, not dropped.
    expect(String(failures[0])).toContain('refused on request');
    expect(await readNotifications(app, receptionist.headers)).toEqual([]);
    expect((await getBooking(app, customer.headers, booking.id)).statusCode).toBe(200);
    const event = await db
      .selectFrom('booking_events')
      .select(['attempts', 'processed_at'])
      .where('booking_id', '=', booking.id)
      .executeTakeFirstOrThrow();
    expect(event).toEqual({ attempts: 1, processed_at: null });

    // Not due yet: another round leaves it; once the cause is gone and it is due, it is taken again.
    await runWorker(app);
    expect(await readNotifications(app, receptionist.headers)).toEqual([]);
    await stopFailing();
    await db
      .updateTable('booking_events')
      .set({ next_attempt_at: new Date(0) })
      .where('booking_id', '=', booking.id)
      .execute();
    await runWorker(app);
    expect(await readNotifications(app, receptionist.headers)).toHaveLength(1);
  });

  it('B-22 AC-3: a delivery that failed too often is left alone and the cause was reported @BKG-EVT-001', async () => {
    const app = await testApp();
    const scene = await seedNotificationScene(app);
    await postDeliveryFailure(app, { email: scene.receptionist.email, times: 1 });
    const failures: unknown[] = [];

    await runWorker(app, failures);

    expect(String(failures[0])).toContain('Delivery failed on request');
    // Tried ten times already: the next round does not take it, so it cannot hold back other e-mails.
    await openTestDb()
      .updateTable('email_deliveries')
      .set({ attempts: 10 })
      .where('recipient_id', '=', scene.receptionist.id)
      .execute();
    await runWorker(app);
    expect(await listNotificationMails(app, scene.receptionist.email)).toEqual([]);
    expect(await readNotifications(app, scene.receptionist.headers)).toHaveLength(1);
  });
});
