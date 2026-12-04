import { type Listed, listIds, readBody } from '../support/body.ts';
import { buildAuthHeader } from '../support/accounts.ts';
import { BookingStatus, createBooking, TEST_PHONE } from '../support/bookings.ts';
import { buildStay } from '../support/dates.ts';
import { expect, test } from '../support/fixtures.ts';
import { runOutboxRound, readMails } from '../support/mails.ts';
import { readProblem } from '../support/problem.ts';

test('B-09 AC-1: a new booking reaches the hotel’s receptionist in the app @BKG-NTF-001', async ({
  api,
  receptionist,
  awaiting,
}) => {
  const booking = awaiting;
  await runOutboxRound(api);
  const response = await api.get('notifications', { headers: buildAuthHeader(receptionist) });
  expect(response.status()).toBe(200);
  expect((await readBody<Listed>(response)).items).toContainEqual(
    expect.objectContaining({ type: 'BOOKING_CREATED', bookingId: booking.id, read: false })
  );
});

test('B-09 AC-1: a new booking reaches the hotel’s receptionist by e-mail @BKG-NTF-001', async ({
  api,
  customer,
  hotel,
  room,
  receptionist,
}) => {
  const booked = await api.post('bookings', {
    headers: buildAuthHeader(customer),
    data: {
      roomId: room.id,
      ...buildStay({ fromToday: 15, nights: 2 }),
      guests: 1,
      phone: TEST_PHONE,
    },
  });
  expect(booked.status()).toBe(201);
  expect((await readBody(booked)).status).toBe(BookingStatus.Requested);
  await runOutboxRound(api);
  const mails = await readMails(api, receptionist.email);
  expect(mails.map(mail => mail.text).join('\n')).toContain(hotel.name);
});

test('B-09 AC-2: a rejection reaches the customer with its reason @BKG-NTF-001', async ({
  api,
  customer,
  receptionist,
  awaiting,
}) => {
  const booking = awaiting;
  const rejected = await api.post(`desk/bookings/${booking.id}/reject`, {
    headers: buildAuthHeader(receptionist),
    data: { reason: 'Номер на ремонті' },
  });
  expect(rejected.status()).toBe(200);
  await runOutboxRound(api);
  const response = await api.get('notifications', { headers: buildAuthHeader(customer) });
  expect(response.status()).toBe(200);
  expect((await readBody<Listed>(response)).items).toContainEqual(
    expect.objectContaining({
      type: 'BOOKING_REJECTED',
      bookingId: booking.id,
      reason: 'Номер на ремонті',
    })
  );
});

test('B-09 AC-3: marking all read lowers the unread count to none @BKG-NTF-001', async ({
  api,
  customer,
  room,
  receptionist,
}) => {
  await createBooking(api, customer, {
    roomId: room.id,
    stay: buildStay({ fromToday: 15, nights: 2 }),
  });
  await runOutboxRound(api);
  const before = await readBody<Listed>(
    await api.get('notifications/unread-count', { headers: buildAuthHeader(receptionist) })
  );
  expect(before.count).toBe(1);
  const marked = await api.post('notifications/read-all', {
    headers: buildAuthHeader(receptionist),
  });
  expect(marked.status()).toBe(204);
  const after = await api.get('notifications/unread-count', {
    headers: buildAuthHeader(receptionist),
  });
  expect(after.status()).toBe(200);
  expect((await readBody(after)).count).toBe(0);
});

test('B-09 AC-3: another user’s notification cannot be marked @BKG-NTF-001 @BKG-AUTH-001', async ({
  api,
  customer,
  room,
  receptionist,
}) => {
  await createBooking(api, customer, {
    roomId: room.id,
    stay: buildStay({ fromToday: 15, nights: 2 }),
  });
  await runOutboxRound(api);
  const [notificationId] = listIds(
    await readBody<Listed>(
      await api.get('notifications', { headers: buildAuthHeader(receptionist) })
    )
  );
  const response = await api.post(`notifications/${String(notificationId)}/read`, {
    headers: buildAuthHeader(customer),
  });
  expect(response.status()).toBe(404);
  expect((await readProblem(response)).status).toBe(404);
});

test('B-09 AC-4: an admin has no notifications @BKG-NTF-001', async ({ api, admin }) => {
  const response = await api.get('notifications', { headers: buildAuthHeader(admin) });
  expect(response.status()).toBe(403);
  expect((await readProblem(response)).status).toBe(403);
});
