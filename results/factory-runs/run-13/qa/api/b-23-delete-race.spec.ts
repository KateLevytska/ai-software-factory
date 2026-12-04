import {
  buildBookingBody,
  buildHotelStay,
  createBookableRoom,
  sendBookingCreate,
} from '../support/bookings.ts';
import { expect } from '../support/fixtures.ts';
import { test } from '../support/fixtures/bookings.ts';
import { DELETION_ROWS, expectOneAccepted, RACE_WINNERS } from '../support/hotel-deletion.ts';

const RACE_ROUNDS = 4;
const DELETION_RACE_TIMEOUT_MS = 30_000;
const RACE_FIRST_STAY_DAYS = 20;
const RACE_STAY_STEP_DAYS = 5;
const RACE_STAY_NIGHTS = 2;

for (const row of DELETION_ROWS) {
  test(`B-23 AC-4: deleting a ${row.target} and booking its room at once accepts exactly one @BKG-RES-003`, async ({
    admin,
    api,
    customer,
    made,
  }) => {
    test.setTimeout(DELETION_RACE_TIMEOUT_MS);
    const rounds = await Promise.all(
      Array.from({ length: RACE_ROUNDS }, () => createBookableRoom(admin, made))
    );

    const outcomes = await Promise.all(
      rounds.map(async (bookable, index) => {
        const ids = { hotelId: bookable.hotel.id, roomId: bookable.room.id };
        const stay = buildHotelStay(
          bookable.hotel,
          RACE_FIRST_STAY_DAYS + index * RACE_STAY_STEP_DAYS,
          RACE_STAY_NIGHTS
        );
        const [deletion, booking] = await Promise.all([
          row.send(admin, ids),
          sendBookingCreate(api, customer.accessToken, buildBookingBody(ids.roomId, stay)),
        ]);
        return { ids, deletion, booking };
      })
    );

    expect(outcomes).toHaveLength(RACE_ROUNDS);
    for (const outcome of outcomes) {
      expect(RACE_WINNERS).toContainEqual([outcome.deletion.status(), outcome.booking.status()]);
      await expectOneAccepted(admin, row, outcome);
    }
  });
}
