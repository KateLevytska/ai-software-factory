import { fetchDeskList } from '../support/desk.ts';
import { expect } from '../support/fixtures.ts';
import { test } from '../support/fixtures/desk.ts';
import {
  DELETION_ROWS,
  deleteAfterCompletedStay,
  DeletionTarget,
  fetchPastBookingAfterDeletion,
} from '../support/hotel-deletion.ts';
import { HttpStatus } from '../support/http.ts';

for (const row of DELETION_ROWS) {
  test(`B-23 AC-3: after a ${row.target} is deleted GET /bookings still names its hotel and room @BKG-RES-003`, async ({
    admin,
    customer,
    frontDesk,
  }) => {
    const { response, booking } = await fetchPastBookingAfterDeletion(admin, row, {
      desk: frontDesk,
      owner: customer,
    });

    expect(response.status()).toBe(HttpStatus.Ok);
    expect(booking?.status).toBe('COMPLETED');
    expect(booking?.hotel.name).toBe(frontDesk.hotel.name);
    expect(booking?.room.name).toBe(frontDesk.room.name);
  });

  test(`B-23 AC-3: after a ${row.target} is deleted GET /desk/bookings still names its hotel and room @BKG-RES-003`, async ({
    admin,
    api,
    customer,
    frontDesk,
  }) => {
    const bookingId = await deleteAfterCompletedStay(admin, row, {
      desk: frontDesk,
      customerId: customer.user.id,
    });

    const { response, page } = await fetchDeskList(api, frontDesk.token);

    expect(response.status()).toBe(HttpStatus.Ok);
    const booking = page.items.find(item => item.id === bookingId);
    expect(booking?.status).toBe('COMPLETED');
    expect(booking?.hotel.name).toBe(frontDesk.hotel.name);
    expect(booking?.room.name).toBe(frontDesk.room.name);
  });

  test(`B-23 AC-3: after a ${row.target} is deleted the booking says the hotel is deleted only for a hotel @BKG-RES-003`, async ({
    admin,
    customer,
    frontDesk,
  }) => {
    const { response, booking } = await fetchPastBookingAfterDeletion(admin, row, {
      desk: frontDesk,
      owner: customer,
    });

    expect(response.status()).toBe(HttpStatus.Ok);
    expect(booking?.hotel.deleted).toBe(row.target === DeletionTarget.Hotel);
  });
}
