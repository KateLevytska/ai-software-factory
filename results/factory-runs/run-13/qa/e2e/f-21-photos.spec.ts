import { expect, test } from '../support/fixtures/hotel-page.ts';
import { createHotelWithNewPhotos } from '../support/hotel-page.ts';
import { PLACEHOLDER_SRC } from '../support/frame-texts.ts';
import { HotelPage } from './hotel-page.page.ts';

const PHOTOS = 3;
const POSITIONS = [1, 2, 3];

for (const position of POSITIONS) {
  test(`F-21 AC-6: pressing photo ${position} of ${PHOTOS} opens the viewer at it`, async ({
    page,
    showcase,
  }) => {
    const hotelPage = new HotelPage(page);
    await hotelPage.open(showcase.hotel.id);
    await hotelPage.locatePhoto(position).click();
    await expect(hotelPage.locateViewer()).toBeVisible();
    await expect(hotelPage.locateViewer().getByText(`${position} / ${PHOTOS}`)).toBeVisible();
  });
}

test('F-21 AC-6: «Усі фото · 3» opens the viewer', async ({ page, showcase }) => {
  const hotelPage = new HotelPage(page);
  await hotelPage.open(showcase.hotel.id);
  await hotelPage.locateAllPhotosChip().click();
  await expect(hotelPage.locateViewer()).toBeVisible();
});

const FEW_PHOTOS = [
  { count: 1, places: 1, chips: 0 },
  { count: 2, places: 2, chips: 1 },
];

for (const row of FEW_PHOTOS) {
  test(`F-21 AC-6: a hotel with ${row.count} photo(s) has ${row.places} place(s) for them`, async ({
    page,
    admin,
    made,
  }) => {
    const hotel = await createHotelWithNewPhotos({ admin, made }, row.count);
    const hotelPage = new HotelPage(page);
    await hotelPage.open(hotel.id);
    await expect(hotelPage.locateName()).toHaveText(hotel.name);
    await expect(hotelPage.locatePhotoPlaces()).toHaveCount(row.places);
    await expect(hotelPage.locateAllPhotosChip()).toHaveCount(row.chips);
  });
}

test('F-21 AC-6: a hotel with one photo opens the viewer from its only place', async ({
  page,
  admin,
  made,
}) => {
  const hotel = await createHotelWithNewPhotos({ admin, made }, 1);
  const hotelPage = new HotelPage(page);
  await hotelPage.open(hotel.id);
  await hotelPage.locatePhoto(1).click();
  await expect(hotelPage.locateViewer().getByText('1 / 1')).toBeVisible();
});

test('F-21 AC-6: a hotel without a photo has one place with the default picture, not a button', async ({
  page,
  admin,
  made,
}) => {
  const hotel = await createHotelWithNewPhotos({ admin, made }, 0);
  const hotelPage = new HotelPage(page);
  await hotelPage.open(hotel.id);
  await expect(hotelPage.locateName()).toHaveText(hotel.name);
  await expect(hotelPage.locateGalleryPlaces()).toHaveCount(1);
  await expect(hotelPage.locateGalleryPlaces().getByRole('presentation')).toHaveAttribute(
    'src',
    PLACEHOLDER_SRC
  );
  await expect(hotelPage.locatePhotoPlaces()).toHaveCount(0);
  await expect(hotelPage.locateAllPhotosChip()).toHaveCount(0);
});
