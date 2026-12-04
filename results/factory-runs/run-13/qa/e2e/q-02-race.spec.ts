import { expect } from '@playwright/test';
import { HotelPage } from './hotel-page.page.ts';
import { JOURNEY_TEXT } from '../support/customer-journey-texts.ts';
import { JOURNEY_GUESTS, signInCustomer } from '../support/customer-journey.ts';
import { test } from '../support/fixtures/customer-journey.ts';
import { readBaseOrigin } from '../support/network.ts';

test('Q-02 AC-4: of two customers booking one room for one stay at once, one books and the other sees it was taken @BKG-INV-001', async ({
  browser,
  api,
  made,
  journey,
}) => {
  test.setTimeout(90_000);
  const { hotel, stay } = journey;
  const contexts = await Promise.all(
    [0, 1].map(() => browser.newContext({ baseURL: readBaseOrigin() }))
  );
  try {
    const hotelPages: HotelPage[] = [];
    for (const context of contexts) {
      const page = await context.newPage();
      await signInCustomer(page, { api, made });
      const hotelPage = new HotelPage(page);
      await hotelPage.open(hotel.hotel.id, stay, JOURNEY_GUESTS);
      await hotelPage.openRoom(hotel.room.name);
      hotelPages.push(hotelPage);
    }
    await Promise.all(hotelPages.map(hotelPage => hotelPage.bookInDialog.click()));

    for (const hotelPage of hotelPages) {
      await expect(
        hotelPage.locateAnswer(JOURNEY_TEXT.booked).or(hotelPage.locateAnswer(JOURNEY_TEXT.taken))
      ).toBeVisible();
    }
    const answers = await Promise.all(
      hotelPages.map(async hotelPage => ({
        hotelPage,
        booked: await hotelPage.locateAnswer(JOURNEY_TEXT.booked).count(),
        taken: await hotelPage.locateAnswer(JOURNEY_TEXT.taken).count(),
      }))
    );
    expect(answers.filter(answer => answer.booked === 1 && answer.taken === 0)).toHaveLength(1);
    const loser = answers.find(answer => answer.taken === 1 && answer.booked === 0);
    expect(loser).toBeDefined();
    const taken = loser!.hotelPage.locateAnswer(JOURNEY_TEXT.taken);
    await expect(taken).toContainText(hotel.room.name);
    await taken.getByRole('button', { name: JOURNEY_TEXT.searchAgain }).click();
    await expect(loser!.hotelPage.noRooms).toBeVisible();
  } finally {
    await Promise.all(contexts.map(context => context.close()));
  }
});
