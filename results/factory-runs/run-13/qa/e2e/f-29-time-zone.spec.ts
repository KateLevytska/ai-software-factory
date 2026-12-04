import { expect, test } from '../support/fixtures/reception.ts';
import { EASTERN_ZONE, WESTERN_ZONE } from '../support/bookings.ts';
import { RECEPTION_STAY_NIGHTS } from '../support/reception-data.ts';
import { buildPeriodCount, buildStayHeading } from '../support/reception-texts.ts';

/**
 * The browser's zone and the hotel's lie on the two sides of UTC, 25 hours apart: a date that goes
 * through the browser's zone or through UTC moves by a day in one row, the other row catches the
 * opposite shift.
 */
const BROWSER_ZONE_ROWS = [
  { name: 'a browser west of the hotel', browserZone: WESTERN_ZONE, hotelZone: EASTERN_ZONE },
  { name: 'a browser east of the hotel', browserZone: EASTERN_ZONE, hotelZone: WESTERN_ZONE },
];

for (const row of BROWSER_ZONE_ROWS) {
  test.describe(row.name, () => {
    test.use({ timezoneId: row.browserZone });

    test('F-29 AC-2: the days chosen in the calendar are the hotel days in the URL @BKG-INV-004', async ({
      openZonedReception,
    }) => {
      const { reception, checkIn, checkOut, lastName } = await openZonedReception(row.hotelZone);
      await reception.open();
      await reception.choosePeriod(checkIn, checkOut);
      await reception.submitSearch();
      await expect(reception.count).toHaveText(buildPeriodCount(1, checkIn, checkOut));
      await expect(reception.locateCard(lastName)).toHaveCount(1);
      expect(reception.readQuery().get('from')).toBe(checkIn);
      expect(reception.readQuery().get('to')).toBe(checkOut);
    });

    test("F-29 AC-3: a card shows the hotel's check-in and check-out days @BKG-INV-004", async ({
      openZonedReception,
    }) => {
      const { reception, checkIn, checkOut, lastName } = await openZonedReception(row.hotelZone);
      await reception.open();
      await expect(reception.locateCard(lastName).getByRole('heading', { level: 3 })).toHaveText(
        buildStayHeading(checkIn, checkOut, RECEPTION_STAY_NIGHTS)
      );
    });
  });
}
