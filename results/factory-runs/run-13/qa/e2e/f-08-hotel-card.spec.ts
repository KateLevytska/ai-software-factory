import { expect, test } from '@playwright/test';
import { CardsPage } from './cards.page.ts';
import {
  AMENITIES,
  AmenityVariant,
  CardSection,
  HOTEL_ACTION,
  HOTEL_ARROW_LINK,
  HOTEL_ARROW_LINK_LABEL,
  HOTEL_CITY,
  HOTEL_FREE_ROOMS,
  HOTEL_NAME,
  HOTEL_PLACE,
  buildHotelPricePattern,
  HOTEL_PRICE_AMOUNT,
  HOTEL_SAMPLE_VARIANT_HEADINGS,
  HOTEL_STARS_WORDS,
  HotelCardSample,
  PLACEHOLDER_PICTURE,
  SCORE_DEFAULT_TEXT,
  SCORE_WORD,
} from '../support/card-texts.ts';

const LIST_SAMPLES = [HotelCardSample.WithScore, HotelCardSample.WithoutScore];
const PHOTO_SAMPLES = [HotelCardSample.PhotoWithPhoto, HotelCardSample.PhotoWithoutPhoto];

HOTEL_SAMPLE_VARIANT_HEADINGS.forEach((heading, index) => {
  test(`F-08 AC-1: the gallery shows the hotel card sample «${heading}»`, async ({ page }) => {
    const cards = new CardsPage(page);
    await cards.open();
    await expect(cards.locateVariantHeading(CardSection.HotelCard, heading)).toBeVisible();
    await expect(cards.locateCards(CardSection.HotelCard)).toHaveCount(
      HOTEL_SAMPLE_VARIANT_HEADINGS.length
    );
    await expect(
      cards.locateCard(CardSection.HotelCard, index).getByRole('heading', {
        level: 3,
        name: HOTEL_NAME,
      })
    ).toBeVisible();
  });
});

for (const sample of LIST_SAMPLES) {
  const name = HotelCardSample[sample];

  test(`F-08 AC-1: the list hotel card (${name}) shows the stars, the city and country`, async ({
    page,
  }) => {
    const cards = new CardsPage(page);
    await cards.open();
    const card = cards.locateCard(CardSection.HotelCard, sample);
    await expect(card.getByText(HOTEL_STARS_WORDS, { exact: true })).toHaveCount(1);
    await expect(card.getByText(HOTEL_PLACE, { exact: true })).toBeVisible();
  });

  test(`F-08 AC-1: the list hotel card (${name}) shows two amenities and the price per night`, async ({
    page,
  }) => {
    const cards = new CardsPage(page);
    await cards.open();
    const card = cards.locateCard(CardSection.HotelCard, sample);
    await expect(card.getByRole('listitem')).toHaveText([...AMENITIES[AmenityVariant.Default]]);
    await expect(
      card.getByText(buildHotelPricePattern(await cards.readPrice(HOTEL_PRICE_AMOUNT)))
    ).toBeVisible();
  });

  test(`F-08 AC-1: the list hotel card (${name}) has «${HOTEL_ACTION}» as a link`, async ({
    page,
  }) => {
    const cards = new CardsPage(page);
    await cards.open();
    const link = cards
      .locateCard(CardSection.HotelCard, sample)
      .getByRole('link', { name: HOTEL_ACTION, exact: true });
    await expect(link).toHaveAttribute('href', /^\/\S*/);
  });
}

test('F-08 AC-1: the list hotel card with a score shows the score', async ({ page }) => {
  const cards = new CardsPage(page);
  await cards.open();
  const card = cards.locateCard(CardSection.HotelCard, HotelCardSample.WithScore);
  await expect(card.getByRole('paragraph').filter({ hasText: SCORE_WORD })).toHaveText(
    SCORE_DEFAULT_TEXT,
    {
      useInnerText: true,
    }
  );
});

test('F-08 AC-1: the list hotel card without a score shows none, and still the rest', async ({
  page,
}) => {
  const cards = new CardsPage(page);
  await cards.open();
  const card = cards.locateCard(CardSection.HotelCard, HotelCardSample.WithoutScore);
  await expect(card.getByRole('heading', { level: 3, name: HOTEL_NAME })).toBeVisible();
  await expect(
    card.getByText(buildHotelPricePattern(await cards.readPrice(HOTEL_PRICE_AMOUNT)))
  ).toBeVisible();
  // the card with a score shows the word, so a score drawn here would show it too
  await expect(card.getByText(SCORE_WORD)).toHaveCount(0);
});

for (const sample of PHOTO_SAMPLES) {
  const name = HotelCardSample[sample];

  test(`F-08 AC-1: the photo hotel card (${name}) shows only the stars, the name, the city and the free rooms`, async ({
    page,
  }) => {
    const cards = new CardsPage(page);
    await cards.open();
    const card = cards.locateCard(CardSection.HotelCard, sample);
    await expect(card).toHaveText(
      new RegExp(
        `^${HOTEL_STARS_WORDS}[\\s·]+${HOTEL_NAME}[\\s·]+${HOTEL_CITY}[\\s·]+${HOTEL_FREE_ROOMS}$`
      ),
      { useInnerText: true }
    );
  });

  test(`F-08 AC-1: the photo hotel card (${name}) has an arrow link named after the hotel`, async ({
    page,
  }) => {
    const cards = new CardsPage(page);
    await cards.open();
    const link = cards
      .locateCard(CardSection.HotelCard, sample)
      .getByRole('link', { name: HOTEL_ARROW_LINK, exact: true });
    await expect(link).toHaveAttribute('href', /^\/\S*/);
    await expect(link).toHaveAttribute('aria-label', HOTEL_ARROW_LINK_LABEL);
  });
}

test('F-08 AC-1: the photo hotel card with a photo shows that photo', async ({ page }) => {
  const cards = new CardsPage(page);
  await cards.open();
  const card = cards.locateCard(CardSection.HotelCard, HotelCardSample.PhotoWithPhoto);
  await expect(cards.locateDecorativePicture(card)).not.toHaveAttribute('src', PLACEHOLDER_PICTURE);
});

test('F-08 AC-1: the photo hotel card without a photo shows the default picture', async ({
  page,
}) => {
  const cards = new CardsPage(page);
  await cards.open();
  const card = cards.locateCard(CardSection.HotelCard, HotelCardSample.PhotoWithoutPhoto);
  await expect(cards.locateDecorativePicture(card)).toHaveAttribute('src', PLACEHOLDER_PICTURE);
});
