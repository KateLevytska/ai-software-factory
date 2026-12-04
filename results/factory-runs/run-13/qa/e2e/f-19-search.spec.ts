import { expect } from '@playwright/test';
import { HotelsPage } from './hotels.page.ts';
import {
  BOOKING_TIME_ZONE,
  buildBookingBody,
  createBooking,
  createCustomerWithPhone,
} from '../support/bookings.ts';
import { addDays, buildIsoStayFromNextMonth, buildStay } from '../support/dates.ts';
import { test } from '../support/fixtures/hotels-list.ts';
import { AMENITY_WORDS, HOTELS_TEXT, ListParam } from '../support/hotels-list-texts.ts';
import { PRODUCT_CONFIG } from '../support/product.ts';
import { createListedHotel, SAMPLE_SPEC } from '../support/hotels-list.ts';

const BOOKED_STAY_NIGHTS = 2;
const BOOKED_FROM_TODAY = 30;
const PRODUCT_GUESTS_MAX = PRODUCT_CONFIG.domain.stay.guestsMax;
const PAGE_SIZE_OF_LIST = PRODUCT_CONFIG.domain.pages.hotels;

test('F-19 AC-2: a destination chosen from the list narrows the list and the address @BKG-RES-002', async ({
  page,
  catalog,
  admin,
  made,
}) => {
  const other = await createListedHotel(admin, made, {
    city: `${catalog.city}x`,
    name: `${catalog.alpha.name} other`,
    spec: SAMPLE_SPEC,
  });
  const list = new HotelsPage(page);
  await list.open();
  await list.chooseDestination(catalog.city);
  await list.search.click();
  await list.expectCards(catalog.inOrder.map(hotel => hotel.name));
  expect(list.readQuery().get(ListParam.City)).toBe(catalog.city);
  await expect(list.locateCard(other.name)).toHaveCount(0);
});

test('F-19 AC-2: a hotel chosen from the list is the only one listed @BKG-RES-002', async ({
  page,
  catalog,
}) => {
  const list = new HotelsPage(page);
  await list.open();
  await list.chooseDestination(`${catalog.charlie.name}, ${catalog.city}`);
  await list.search.click();
  await list.expectCards([catalog.charlie.name]);
  expect(list.readQuery().get(ListParam.HotelId)).toBe(catalog.charlie.id);
});

test('F-19 AC-2: dates chosen in the calendar hide a hotel booked for them @BKG-INV-001', async ({
  page,
  catalog,
  api,
  made,
}) => {
  const stay = buildIsoStayFromNextMonth(BOOKED_STAY_NIGHTS);
  const customer = await createCustomerWithPhone(api, made);
  await createBooking(api, customer.accessToken, buildBookingBody(catalog.alpha.roomId, stay));
  const list = new HotelsPage(page);
  await list.open({ [ListParam.City]: catalog.city });
  await list.expectCards(catalog.inOrder.map(hotel => hotel.name));
  await list.chooseStayNextMonth(BOOKED_STAY_NIGHTS);
  await list.search.click();
  await list.expectCards(catalog.inOrder.slice(1).map(hotel => hotel.name));
  expect(list.readQuery().get(ListParam.CheckIn)).toBe(stay.checkIn);
  expect(list.readQuery().get(ListParam.CheckOut)).toBe(stay.checkOut);
});

const STAY_ROWS = [
  { name: 'overlapping by one night', shiftDays: 1, listed: false },
  { name: 'starting on the check-out day', shiftDays: BOOKED_STAY_NIGHTS, listed: true },
  { name: 'ending on the check-in day', shiftDays: -BOOKED_STAY_NIGHTS, listed: true },
] as const;

for (const row of STAY_ROWS) {
  test(`F-19 AC-2: a stay ${row.name} of a booked room is ${row.listed ? 'listed' : 'not listed'} @BKG-INV-001`, async ({
    page,
    catalog,
    api,
    made,
  }) => {
    const booked = buildStay({
      timeZone: BOOKING_TIME_ZONE,
      fromToday: BOOKED_FROM_TODAY,
      nights: BOOKED_STAY_NIGHTS,
    });
    const customer = await createCustomerWithPhone(api, made);
    await createBooking(api, customer.accessToken, buildBookingBody(catalog.alpha.roomId, booked));
    const checkIn = addDays(booked.checkIn, row.shiftDays);
    const list = new HotelsPage(page);
    await list.open({
      [ListParam.City]: catalog.city,
      [ListParam.CheckIn]: checkIn,
      [ListParam.CheckOut]: addDays(checkIn, BOOKED_STAY_NIGHTS),
    });
    await expect(list.locateCard(catalog.echo.name)).toBeVisible();
    await expect(list.locateCard(catalog.alpha.name)).toHaveCount(row.listed ? 1 : 0);
  });
}

test('F-19 AC-2: guests chosen with the stepper hide hotels whose rooms are too small @BKG-INV-002', async ({
  page,
  catalog,
}) => {
  const list = new HotelsPage(page);
  await list.open({ [ListParam.City]: catalog.city });
  await list.moreGuests.click();
  await list.moreGuests.click();
  await expect(list.guests.getByRole('status')).toHaveText('3 гості');
  await list.search.click();
  await list.expectCards([catalog.charlie, catalog.delta, catalog.echo].map(hotel => hotel.name));
  expect(list.readQuery().get(ListParam.Guests)).toBe('3');
});

test('F-19 AC-2: guests equal to the capacity of a room are accepted @BKG-INV-002', async ({
  page,
  catalog,
}) => {
  const list = new HotelsPage(page);
  await list.open({ [ListParam.City]: catalog.city, [ListParam.Guests]: '2' });
  await list.expectCards(catalog.inOrder.map(hotel => hotel.name));
});

test('F-19 AC-2: the guests stepper stops at the least and the most guests', async ({
  page,
  catalog,
}) => {
  const list = new HotelsPage(page);
  await list.open({ [ListParam.City]: catalog.city });
  await expect(list.lessGuests).toBeDisabled();
  await expect(list.moreGuests).toBeEnabled();
  await list.open({
    [ListParam.City]: catalog.city,
    [ListParam.Guests]: String(PRODUCT_GUESTS_MAX),
  });
  await expect(list.moreGuests).toBeDisabled();
  await expect(list.lessGuests).toBeEnabled();
  await expect(list.guests.getByRole('status')).toContainText(String(PRODUCT_GUESTS_MAX));
});

test('F-19 AC-2: a price range chosen in the filter narrows the list and the address @BKG-RES-002', async ({
  page,
  catalog,
}) => {
  const list = new HotelsPage(page);
  await list.open({ [ListParam.City]: catalog.city });
  await list.enterPrice('1500', '3500');
  await list.priceDialog.getByRole('button', { name: HOTELS_TEXT.apply }).click();
  await list.expectCards([catalog.bravo, catalog.charlie, catalog.delta].map(hotel => hotel.name));
  expect(list.readQuery().get(ListParam.PriceFrom)).toBe('1500');
  expect(list.readQuery().get(ListParam.PriceTo)).toBe('3500');
});

test('F-19 AC-2: a price range includes its own ends @BKG-RES-002', async ({ page, catalog }) => {
  const list = new HotelsPage(page);
  await list.open({
    [ListParam.City]: catalog.city,
    [ListParam.PriceFrom]: '2000',
    [ListParam.PriceTo]: '2000',
  });
  await list.expectCards([catalog.bravo.name]);
});

test('F-19 AC-2: one amenity chosen leaves the hotels that have it @BKG-RES-002', async ({
  page,
  catalog,
}) => {
  const list = new HotelsPage(page);
  await list.open({ [ListParam.City]: catalog.city });
  await list.chooseAmenities([AMENITY_WORDS.pool]);
  await list.expectCards([catalog.bravo, catalog.charlie, catalog.echo].map(hotel => hotel.name));
  expect(list.readQuery().getAll(ListParam.Amenities).join(',')).toBe('pool');
});

test('F-19 AC-2: two amenities chosen leave the hotels that have both @BKG-RES-002', async ({
  page,
  catalog,
}) => {
  const list = new HotelsPage(page);
  await list.open({ [ListParam.City]: catalog.city });
  await list.chooseAmenities([AMENITY_WORDS.pool, AMENITY_WORDS.spa]);
  await list.expectCards([catalog.charlie, catalog.echo].map(hotel => hotel.name));
});

const SORT_ROWS = [
  {
    option: HOTELS_TEXT.sortPriceUp,
    value: 'price,asc',
    order: ['alpha', 'bravo', 'charlie', 'delta', 'echo'],
  },
  {
    option: HOTELS_TEXT.sortPriceDown,
    value: 'price,desc',
    order: ['echo', 'charlie', 'delta', 'bravo', 'alpha'],
  },
] as const;

for (const row of SORT_ROWS) {
  test(`F-19 AC-2: «${row.option}» orders by price, equal prices by name @BKG-RES-002`, async ({
    page,
    catalog,
  }) => {
    const list = new HotelsPage(page);
    await list.open({ [ListParam.City]: catalog.city });
    await list.chooseSort(row.option);
    await list.expectCards(row.order.map(key => catalog[key].name));
    expect(list.readQuery().get(ListParam.Sort)).toBe(row.value);
  });
}

test('F-19 AC-2: the list has no stars filter and a stars parameter does not filter @BKG-RES-002', async ({
  page,
  catalog,
}) => {
  const list = new HotelsPage(page);
  await list.open({ [ListParam.City]: catalog.city, stars: '5' });
  await list.expectCards(catalog.inOrder.map(hotel => hotel.name));
  await expect(list.priceTrigger).toBeVisible();
  await expect(page.getByRole('combobox', { name: /зір/i })).toHaveCount(0);
  await expect(page.getByRole('button', { name: /зір/i })).toHaveCount(0);
  await expect(page.getByRole('group', { name: /зір/i })).toHaveCount(0);
});

test('F-19 AC-2: opening the address again shows the same search', async ({ page, catalog }) => {
  const list = new HotelsPage(page);
  await list.open({ [ListParam.City]: catalog.city });
  await list.enterPrice('1500', '5000');
  await list.priceDialog.getByRole('button', { name: HOTELS_TEXT.apply }).click();
  await list.chooseSort(HOTELS_TEXT.sortPriceDown);
  await list.chooseAmenities([AMENITY_WORDS.pool]);
  const expected = [catalog.echo, catalog.charlie, catalog.bravo].map(hotel => hotel.name);
  await list.expectCards(expected);
  const address = page.url();
  await page.reload();
  await list.expectCards(expected);
  await expect(list.sort).toContainText(HOTELS_TEXT.sortPriceDown);
  await expect(list.destination).toContainText(catalog.city);
  expect(page.url()).toBe(address);
});

test('F-19 AC-2: a new search goes back to the first page @BKG-RES-002', async ({
  page,
  bigCity,
}) => {
  const list = new HotelsPage(page);
  await list.open({ [ListParam.City]: bigCity.city });
  await list.pager.getByRole('button', { name: 'Сторінка 2' }).click();
  await expect(list.cards).toHaveCount(bigCity.hotels.length - PAGE_SIZE_OF_LIST);
  await list.chooseSort(HOTELS_TEXT.sortPriceUp);
  await expect(list.cards).toHaveCount(PAGE_SIZE_OF_LIST);
});
