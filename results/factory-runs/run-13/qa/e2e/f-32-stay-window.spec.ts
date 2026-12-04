import { EASTERN_ZONE, WESTERN_ZONE } from '../support/bookings.ts';
import { addDays, readTodayIn } from '../support/dates.ts';
import { buildVisitor } from '../support/desk-create.ts';
import { expect, test } from '../support/fixtures/new-booking.ts';
import { PRODUCT_CONFIG } from '../support/product.ts';
import { NewBookingDialog } from './new-booking.page.ts';

const { windowDays, maxNights } = PRODUCT_CONFIG.domain.stay;
const WINDOW_CHECK_IN_FROM_TODAY = 10;

test('F-32 AC-2: the last day of the booking window can be the check-in @BKG-INV-003', async ({
  bookingDialog,
  frontDesk,
}) => {
  const today = readTodayIn(frontDesk.hotel.timeZone);
  await bookingDialog.expectDayChoosable(addDays(today, windowDays), true);
});

test('F-32 AC-2: a day past the booking window cannot be chosen @BKG-INV-003', async ({
  bookingDialog,
  frontDesk,
}) => {
  const today = readTodayIn(frontDesk.hotel.timeZone);
  await bookingDialog.expectDayChoosable(addDays(today, windowDays + 1), false);
});

test('F-32 AC-2: a stay of the longest length can be applied @BKG-INV-003', async ({
  bookingDialog,
  frontDesk,
}) => {
  const checkIn = addDays(readTodayIn(frontDesk.hotel.timeZone), WINDOW_CHECK_IN_FROM_TODAY);
  await bookingDialog.chooseCheckIn(checkIn);
  await bookingDialog.chooseCheckOut(addDays(checkIn, maxNights));
  await expect(bookingDialog.locateApply()).toBeEnabled();
});

test('F-32 AC-2: a stay one night longer than the longest cannot be applied @BKG-INV-003', async ({
  bookingDialog,
  frontDesk,
}) => {
  const checkIn = addDays(readTodayIn(frontDesk.hotel.timeZone), WINDOW_CHECK_IN_FROM_TODAY);
  await bookingDialog.chooseCheckIn(checkIn);
  await bookingDialog.chooseCheckOut(addDays(checkIn, maxNights + 1));
  await expect(bookingDialog.locateApply()).toBeDisabled();
});

const DIALOG_ZONE_ROWS = [
  {
    name: 'a hotel a day ahead of the browser',
    browserZone: WESTERN_ZONE,
    hotelZone: EASTERN_ZONE,
  },
  { name: 'a hotel a day behind the browser', browserZone: EASTERN_ZONE, hotelZone: WESTERN_ZONE },
];

for (const row of DIALOG_ZONE_ROWS) {
  test.describe(row.name, () => {
    test.use({ timezoneId: row.browserZone });

    test("F-32 AC-2: the hotel's today can be the check-in and its yesterday cannot @BKG-INV-004", async ({
      page,
      openZonedReception,
    }) => {
      const { reception } = await openZonedReception(row.hotelZone);
      await reception.open();
      const dialog = new NewBookingDialog(page);
      await dialog.open();
      await dialog.typeVisitor(buildVisitor());
      const today = readTodayIn(row.hotelZone);
      await dialog.expectDayChoosable(today, true);
      await dialog.expectDayChoosable(addDays(today, -1), false);
    });
  });
}
