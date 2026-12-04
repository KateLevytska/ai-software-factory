import { expect, test } from '../support/fixtures/hotel-page.ts';
import { createHotelWithNewPhotos } from '../support/hotel-page.ts';
import {
  SHOWCASE_AMENITY_WORDS,
  HOTEL_PAGE_TEXT,
  MEAN_OF_THREE_TEXT,
  STARS_WORDS,
  THREE_REVIEWS_WORDS,
} from '../support/hotel-page-texts.ts';
import { fetchHotelDetails } from '../support/free-rooms.ts';
import { createReviews } from '../support/reviews.ts';
import { SHELL_TEXT } from '../support/shell-texts.ts';
import { generateUnknownId } from '../support/accounts.ts';
import { HttpStatus } from '../support/http.ts';
import { ShellRoute } from '../support/routes.ts';
import { HotelPage } from './hotel-page.page.ts';

for (const [stars, words] of Object.entries(STARS_WORDS)) {
  test(`F-21 AC-1: a hotel of ${stars} stars shows them in words «${words}»`, async ({
    page,
    admin,
    made,
  }) => {
    const hotel = await createHotelWithNewPhotos({ admin, made }, 0, { stars: Number(stars) });
    const hotelPage = new HotelPage(page);
    await hotelPage.open(hotel.id);
    await expect(hotelPage.locateText(words)).toBeVisible();
  });
}

test('F-21 AC-1: a visitor without a session sees the hotel with its name as the one h1', async ({
  page,
  showcase,
}) => {
  const hotelPage = new HotelPage(page);
  await hotelPage.open(showcase.hotel.id);
  await expect(hotelPage.locateName()).toHaveText(showcase.hotel.name);
  await expect(hotelPage.locateName()).toHaveCount(1);
  await expect(page.getByRole('link', { name: SHELL_TEXT.signIn })).toBeVisible();
});

test('F-21 AC-1: the place line shows the city and the country', async ({ page, showcase }) => {
  const hotelPage = new HotelPage(page);
  await hotelPage.open(showcase.hotel.id);
  await expect(
    hotelPage.locateText(`${showcase.hotel.city}, ${showcase.hotel.country}`)
  ).toBeVisible();
});

test('F-21 AC-1: the gallery has a place for each of the three photos and «Усі фото · 3»', async ({
  page,
  showcase,
}) => {
  const hotelPage = new HotelPage(page);
  await hotelPage.open(showcase.hotel.id);
  await expect(hotelPage.locatePhotoPlaces()).toHaveCount(showcase.hotel.photos.length);
  await expect(hotelPage.locateAllPhotosChip()).toHaveText(
    `Усі фото · ${showcase.hotel.photos.length}`
  );
});

test('F-21 AC-1: «Про готель» shows the description', async ({ page, showcase }) => {
  const hotelPage = new HotelPage(page);
  await hotelPage.open(showcase.hotel.id);
  await expect(hotelPage.locateHeading(HOTEL_PAGE_TEXT.aboutHeading)).toBeVisible();
  await expect(hotelPage.locateText(showcase.hotel.description)).toBeVisible();
});

test('F-21 AC-1: the amenities are written in words', async ({ page, showcase }) => {
  const hotelPage = new HotelPage(page);
  await hotelPage.open(showcase.hotel.id);
  for (const key of showcase.hotel.amenities) {
    await expect(hotelPage.locateText(SHOWCASE_AMENITY_WORDS[key] ?? key)).toBeVisible();
  }
});

test('F-21 AC-1: no amenity is shown by its key', async ({ page, showcase }) => {
  const hotelPage = new HotelPage(page);
  await hotelPage.open(showcase.hotel.id);
  await expect(hotelPage.locateText(SHOWCASE_AMENITY_WORDS['pool'] ?? '')).toBeVisible();
  for (const key of showcase.hotel.amenities) {
    await expect(hotelPage.locateText(key)).toHaveCount(0);
  }
});

test('F-21 AC-1: the map is drawn from the hotel’s coordinates', async ({ page, showcase }) => {
  const { latitude, longitude } = showcase.hotel.location;
  const hotelPage = new HotelPage(page);
  await hotelPage.open(showcase.hotel.id);
  await expect(hotelPage.locateMapFrame()).toHaveAttribute(
    'src',
    new RegExp(`q=${latitude},${longitude}\\b`)
  );
});

test('F-21 AC-1: «Мапа» leads to the hotel’s own Google Maps link', async ({ page, showcase }) => {
  const hotelPage = new HotelPage(page);
  await hotelPage.open(showcase.hotel.id);
  await expect(hotelPage.locateMapLink()).toHaveAttribute('href', showcase.hotel.mapLink);
});

test('F-21 AC-1: «Мапа» opens in a new tab', async ({ page, showcase }) => {
  const hotelPage = new HotelPage(page);
  await hotelPage.open(showcase.hotel.id);
  await expect(hotelPage.locateMapLink()).toHaveAttribute('target', '_blank');
  await expect(hotelPage.locateMapLink()).toHaveAttribute('rel', /noopener/);
});

const SCORE_PARTS = [
  { part: 'the mean with one decimal', text: new RegExp(`^${MEAN_OF_THREE_TEXT}$`) },
  { part: 'the number of reviews', text: new RegExp(THREE_REVIEWS_WORDS) },
];

for (const row of SCORE_PARTS) {
  test(`F-21 AC-1: a hotel with reviews shows ${row.part} @BKG-REV-001`, async ({
    page,
    api,
    customer,
    stayRoom,
  }) => {
    await createReviews(api, { stayRoom, customer }, [{ rating: 5 }, { rating: 4 }, { rating: 4 }]);
    const hotelPage = new HotelPage(page);
    await hotelPage.open(stayRoom.hotel.id);
    await expect(hotelPage.locateText(row.text)).toBeVisible();
  });
}

test('F-21 AC-1: a hotel without a review shows no score, only the map @BKG-REV-001', async ({
  page,
  api,
  stayRoom,
}) => {
  const details = await fetchHotelDetails(api, stayRoom.hotel.id);
  expect(details.response.status()).toBe(HttpStatus.Ok);
  expect(details.details.score).toBeNull();
  const hotelPage = new HotelPage(page);
  await hotelPage.open(stayRoom.hotel.id);
  await expect(hotelPage.locateMapLink()).toBeVisible();
  await expect(hotelPage.locateText(/відгук/)).toHaveCount(0);
});

test('F-21 AC-2: an unknown id shows that the hotel was not found', async ({ page }) => {
  const hotelPage = new HotelPage(page);
  await hotelPage.open(generateUnknownId());
  await expect(hotelPage.locateHeading(HOTEL_PAGE_TEXT.notFound)).toBeVisible();
});

test('F-21 AC-2: the not-found state has no search of rooms', async ({ page }) => {
  const hotelPage = new HotelPage(page);
  await hotelPage.open(generateUnknownId());
  await expect(hotelPage.locateHeading(HOTEL_PAGE_TEXT.notFound)).toBeVisible();
  await expect(hotelPage.locateSearch()).toHaveCount(0);
});

test('F-21 AC-2: the not-found state leads back to the hotels', async ({ page }) => {
  const hotelPage = new HotelPage(page);
  await hotelPage.open(generateUnknownId());
  await hotelPage.locateNotFoundLink().click();
  await expect(page).toHaveURL(new RegExp(`${ShellRoute.Hotels}$`));
});
