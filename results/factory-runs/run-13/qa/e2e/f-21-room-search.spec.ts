import { expect, test } from '../support/fixtures/hotel-page.ts';
import { CATEGORY_WORDS } from '../support/admin-rooms-texts.ts';
import {
  FOUND_WORDS,
  GUESTS_WORDS,
  HOTEL_PAGE_TEXT,
  ROOMS_ANY_WORDS,
  ROOMS_WORDS,
  SearchParam,
} from '../support/hotel-page-texts.ts';
import { buildStay } from '../support/dates.ts';
import { PRODUCT_CONFIG } from '../support/product.ts';
import { RoomCategory } from '../support/hotels.ts';
import { ListParam, HOTELS_TEXT } from '../support/hotels-list-texts.ts';
import { HotelPage, Stepper, StepperStep } from './hotel-page.page.ts';
import { HotelsPage } from './hotels.page.ts';

const STEPPER_GUESTS = [2, 5];
/** A stay three days after the showcase's own (30 days from today). */
const NEW_STAY_FROM_TODAY = 33;
const NEW_STAY_NIGHTS = 2;
const GUESTS_AFTER_MORE = 3;
const ROOMS_AFTER_TWO_PRESSES = '2';

test('F-21 AC-3: the dates of the address fill the dates field', async ({ page, showcase }) => {
  const hotelPage = new HotelPage(page);
  await hotelPage.open(showcase.hotel.id, { ...showcase.stay, guests: 2 });
  await expect(hotelPage.dates).toHaveValue(hotelPage.buildRangeText(showcase.stay));
});

for (const guests of STEPPER_GUESTS) {
  test(`F-21 AC-3: ${guests} guests of the address fill the guests' stepper`, async ({
    page,
    showcase,
  }) => {
    const hotelPage = new HotelPage(page);
    await hotelPage.open(showcase.hotel.id, { ...showcase.stay, guests });
    await expect(hotelPage.locateStepperValue(Stepper.Guests)).toHaveText(
      GUESTS_WORDS[guests] ?? ''
    );
  });
}

for (const bucket of PRODUCT_CONFIG.domain.stay.roomsBuckets) {
  test(`F-21 AC-3: the rooms bucket ${bucket} of the address fills the rooms' stepper`, async ({
    page,
    showcase,
  }) => {
    const hotelPage = new HotelPage(page);
    await hotelPage.open(showcase.hotel.id, { ...showcase.stay, guests: 2, rooms: bucket });
    await expect(hotelPage.locateStepperValue(Stepper.Rooms)).toHaveText(ROOMS_WORDS[bucket] ?? '');
  });
}

test("F-21 AC-3: an address without a rooms bucket leaves the rooms' stepper on «Усі кімнати»", async ({
  page,
  showcase,
}) => {
  const hotelPage = new HotelPage(page);
  await hotelPage.open(showcase.hotel.id, { ...showcase.stay, guests: 2 });
  await expect(hotelPage.locateStepperValue(Stepper.Rooms)).toHaveText(ROOMS_ANY_WORDS);
});

test('F-21 AC-3: the category of the address fills the category field', async ({
  page,
  showcase,
}) => {
  const hotelPage = new HotelPage(page);
  await hotelPage.open(showcase.hotel.id, {
    ...showcase.stay,
    guests: 2,
    category: RoomCategory.Suite,
  });
  await expect(hotelPage.locateCategory()).toContainText(CATEGORY_WORDS[RoomCategory.Suite] ?? '');
});

test('F-21 AC-3: the category field offers the categories of the hotel’s own rooms only', async ({
  page,
  showcase,
}) => {
  const hotelPage = new HotelPage(page);
  await hotelPage.open(showcase.hotel.id, { ...showcase.stay, guests: 2 });
  await hotelPage.waitForFound(FOUND_WORDS[3] ?? '');
  const options = await hotelPage.openCategoryList();
  await expect(options).toHaveText([
    HOTEL_PAGE_TEXT.allCategories,
    CATEGORY_WORDS[RoomCategory.Double] ?? '',
    CATEGORY_WORDS[RoomCategory.Suite] ?? '',
  ]);
});

test('F-21 AC-3: a new number of guests is kept in the address after «Знайти»', async ({
  page,
  showcase,
}) => {
  const hotelPage = new HotelPage(page);
  await hotelPage.open(showcase.hotel.id, { ...showcase.stay, guests: 2 });
  await hotelPage.waitForFound(FOUND_WORDS[3] ?? '');
  await hotelPage.chooseStepperStep(Stepper.Guests, StepperStep.More);
  await expect(hotelPage.locateStepperValue(Stepper.Guests)).toHaveText(
    GUESTS_WORDS[GUESTS_AFTER_MORE] ?? ''
  );
  await hotelPage.search();
  await expect
    .poll(() => hotelPage.readSearchParam(SearchParam.Guests))
    .toBe(String(GUESTS_AFTER_MORE));
});

test('F-21 AC-3: new dates are kept in the address after «Знайти» and after a reload', async ({
  page,
  showcase,
}) => {
  const hotelPage = new HotelPage(page);
  const newStay = buildStay({
    timeZone: showcase.hotel.timeZone,
    fromToday: NEW_STAY_FROM_TODAY,
    nights: NEW_STAY_NIGHTS,
  });
  await hotelPage.open(showcase.hotel.id, { ...showcase.stay, guests: 2 });
  await hotelPage.waitForFound(FOUND_WORDS[3] ?? '');
  await hotelPage.chooseStay(newStay);
  await expect(hotelPage.dates).toHaveValue(hotelPage.buildRangeText(newStay));
  await hotelPage.search();
  await expect.poll(() => hotelPage.readSearchParam(SearchParam.CheckIn)).toBe(newStay.checkIn);
  expect(hotelPage.readSearchParam(SearchParam.CheckOut)).toBe(newStay.checkOut);
  await page.reload();
  await expect(hotelPage.dates).toHaveValue(hotelPage.buildRangeText(newStay));
});

test('F-21 AC-3: a new rooms bucket is kept in the address after «Знайти»', async ({
  page,
  showcase,
}) => {
  const hotelPage = new HotelPage(page);
  await hotelPage.open(showcase.hotel.id, { ...showcase.stay, guests: 2 });
  await hotelPage.waitForFound(FOUND_WORDS[3] ?? '');
  await hotelPage.chooseStepperStep(Stepper.Rooms, StepperStep.More);
  await hotelPage.chooseStepperStep(Stepper.Rooms, StepperStep.More);
  await expect(hotelPage.locateStepperValue(Stepper.Rooms)).toHaveText(
    ROOMS_WORDS[ROOMS_AFTER_TWO_PRESSES] ?? ''
  );
  await hotelPage.search();
  await expect
    .poll(() => hotelPage.readSearchParam(SearchParam.Rooms))
    .toBe(ROOMS_AFTER_TWO_PRESSES);
});

test('F-21 AC-3: a chosen category is kept in the address after «Знайти»', async ({
  page,
  showcase,
}) => {
  const hotelPage = new HotelPage(page);
  await hotelPage.open(showcase.hotel.id, { ...showcase.stay, guests: 2 });
  await hotelPage.waitForFound(FOUND_WORDS[3] ?? '');
  await hotelPage.chooseCategory(CATEGORY_WORDS[RoomCategory.Suite] ?? '');
  await hotelPage.search();
  await expect.poll(() => hotelPage.readSearchParam(SearchParam.Category)).toBe(RoomCategory.Suite);
});

test('F-21 AC-3: opening the changed address again shows the same search', async ({
  page,
  showcase,
}) => {
  const hotelPage = new HotelPage(page);
  await hotelPage.open(showcase.hotel.id, { ...showcase.stay, guests: 2 });
  await hotelPage.waitForFound(FOUND_WORDS[3] ?? '');
  await hotelPage.chooseStepperStep(Stepper.Guests, StepperStep.More);
  await hotelPage.search();
  await expect
    .poll(() => hotelPage.readSearchParam(SearchParam.Guests))
    .toBe(String(GUESTS_AFTER_MORE));
  await page.reload();
  await expect(hotelPage.locateStepperValue(Stepper.Guests)).toHaveText(
    GUESTS_WORDS[GUESTS_AFTER_MORE] ?? ''
  );
  await expect(hotelPage.dates).toHaveValue(hotelPage.buildRangeText(showcase.stay));
});

test('F-21 AC-3: the «Переглянути» link of the hotels list brings its dates and guests to this page', async ({
  page,
  showcase,
}) => {
  const hotelPage = new HotelPage(page);
  const list = new HotelsPage(page);
  await list.open({
    [ListParam.CheckIn]: showcase.stay.checkIn,
    [ListParam.CheckOut]: showcase.stay.checkOut,
    [ListParam.Guests]: '2',
  });
  await list.chooseDestination(
    `${showcase.hotel.name}, ${showcase.hotel.city}`,
    showcase.hotel.name
  );
  await list.search.click();
  await list.locateCard(showcase.hotel.name).getByRole('link', { name: HOTELS_TEXT.view }).click();
  await expect(hotelPage.locateName()).toHaveText(showcase.hotel.name);
  await expect(hotelPage.dates).toHaveValue(hotelPage.buildRangeText(showcase.stay));
  await expect(hotelPage.locateStepperValue(Stepper.Guests)).toHaveText(GUESTS_WORDS[2] ?? '');
});
