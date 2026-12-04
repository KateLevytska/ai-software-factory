import { buildStay } from '../support/dates.ts';
import { expect, test } from '../support/fixtures.ts';

test('F-05 AC-1: a hotel of the searched city links to its page with the same stay @BKG-RES-002', async ({
  page,
  hotel,
  room,
}) => {
  expect(room.id).toBeTruthy(); // a hotel is listed only with a room
  const stay = buildStay({ fromToday: 30, nights: 2 });
  await page.goto(
    `hotels?city=${encodeURIComponent(hotel.city)}&checkIn=${stay.checkIn}&checkOut=${stay.checkOut}&guests=1`
  );
  const link = page.getByRole('link', { name: new RegExp(hotel.name) });
  await expect(link).toBeVisible();
  await expect(link).toHaveAttribute(
    'href',
    new RegExp(`/hotels/${hotel.id}\\?.*checkIn=${stay.checkIn}`)
  );
});
