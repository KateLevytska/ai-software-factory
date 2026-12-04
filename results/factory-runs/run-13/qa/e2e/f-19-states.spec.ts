import { expect } from '@playwright/test';
import { HotelsPage } from './hotels.page.ts';
import { buildIsoStayFromNextMonth } from '../support/dates.ts';
import { test } from '../support/fixtures/hotels-list.ts';
import { buildCityName } from '../support/hotels-list.ts';
import { HOTELS_TEXT, ListParam, SEARCH_NIGHTS } from '../support/hotels-list-texts.ts';
import { HttpStatus } from '../support/http.ts';
import { HOTELS_LIST_PATH, recordApiRequests, routeHotelsList } from '../support/network.ts';

const SEARCH_PARAMS = [
  ListParam.City,
  ListParam.CheckIn,
  ListParam.CheckOut,
  ListParam.Guests,
  ListParam.PriceFrom,
  ListParam.PriceTo,
  ListParam.Amenities,
] as const;
const NOTHING_PRICE = '90000';
const FILTERED_CARDS = 2;

test('F-19 AC-5: an empty result says so and suggests changing the conditions', async ({
  page,
}) => {
  const list = new HotelsPage(page);
  await list.open({ [ListParam.City]: buildCityName() });
  await expect(
    list.empty.getByRole('heading', { level: 2, name: HOTELS_TEXT.emptyTitle })
  ).toBeVisible();
  await expect(list.empty).toContainText(HOTELS_TEXT.emptyHint);
  await expect(list.found).toContainText(/Знайдено\s0\sготелів/);
  await expect(list.cards).toHaveCount(0);
});

test('F-19 AC-5: the reset of an empty result clears the destination, dates, guests, price and amenities', async ({
  page,
  catalog,
}) => {
  const stay = buildIsoStayFromNextMonth(SEARCH_NIGHTS);
  const list = new HotelsPage(page);
  await list.open({
    [ListParam.City]: catalog.city,
    [ListParam.CheckIn]: stay.checkIn,
    [ListParam.CheckOut]: stay.checkOut,
    [ListParam.Guests]: '3',
    [ListParam.PriceFrom]: NOTHING_PRICE,
    [ListParam.Amenities]: 'pool',
  });
  await expect(list.empty).toBeVisible();
  await list.empty.getByRole('button', { name: HOTELS_TEXT.reset }).click();
  await expect(list.empty).toHaveCount(0);
  await expect(list.cards.first()).toBeVisible();
  for (const param of SEARCH_PARAMS) expect(list.readQuery().has(param), param).toBe(false);
  await expect(list.destination).not.toContainText(catalog.city);
  await expect(list.dates).toHaveValue('');
  await expect(list.guests.getByRole('status')).toHaveText('1 гість');
});

test('F-19 AC-5: the reset of the filters is offered only while a filter is chosen and clears it', async ({
  page,
  catalog,
}) => {
  const list = new HotelsPage(page);
  await list.open({ [ListParam.City]: catalog.city });
  await expect(list.cards).toHaveCount(catalog.inOrder.length);
  await expect(list.reset).toHaveCount(0);
  await list.open({
    [ListParam.City]: catalog.city,
    [ListParam.PriceFrom]: '2500',
    [ListParam.Amenities]: 'pool',
  });
  await list.expectCards([catalog.charlie, catalog.echo].map(hotel => hotel.name));
  await list.reset.click();
  await expect(list.reset).toHaveCount(0);
  await expect.poll(async () => list.cards.count()).toBeGreaterThan(FILTERED_CARDS);
  expect([...list.readQuery().keys()]).toEqual([]);
});

test('F-19 AC-5: loading shows skeleton cards and a busy search until the answer', async ({
  page,
  catalog,
}) => {
  let release = (): void => undefined;
  const gate = new Promise<void>(resolve => {
    release = resolve;
  });
  const calls = await routeHotelsList(page, async route => {
    await gate;
    await route.continue();
  });
  const list = new HotelsPage(page);
  await list.open({ [ListParam.City]: catalog.city });
  const loading = page.getByRole('status').filter({ hasText: HOTELS_TEXT.loading });
  await expect(loading.first()).toBeVisible();
  await expect(list.search).toBeDisabled();
  await expect(list.cards).toHaveCount(0);
  release();
  await expect(list.cards).toHaveCount(catalog.inOrder.length);
  await expect(list.search).toBeEnabled();
  expect(calls()).toBe(1);
});

test('F-19 AC-5: a failed request shows a message with a retry that loads the list', async ({
  page,
  catalog,
}) => {
  const calls = await routeHotelsList(page, async (route, call) => {
    if (call === 1) {
      await route.fulfill({
        status: HttpStatus.InternalServerError,
        contentType: 'application/problem+json',
        body: JSON.stringify({ title: 'Failed', status: HttpStatus.InternalServerError }),
      });
      return;
    }
    await route.continue();
  });
  const list = new HotelsPage(page);
  await list.open({ [ListParam.City]: catalog.city });
  await expect(list.failed).toBeVisible();
  await expect(list.cards).toHaveCount(0);
  await expect(list.destination).toContainText(catalog.city);
  await page.getByRole('button', { name: HOTELS_TEXT.retry }).click();
  await list.expectCards(catalog.inOrder.map(hotel => hotel.name));
  await expect(list.failed).toHaveCount(0);
  expect(calls()).toBe(2);
});

const CORRECTED_PRICE_TO = '2500';

test('F-19 AC-6: a reversed price range keeps the popover open with the reason until it is corrected', async ({
  page,
  catalog,
}) => {
  const requests = recordApiRequests(page);
  const list = new HotelsPage(page);
  await list.open({ [ListParam.City]: catalog.city });
  await expect(list.cards).toHaveCount(catalog.inOrder.length);
  await list.enterPrice('1500', '1000');
  await expect(list.priceReason).toBeVisible();
  await list.priceDialog.getByRole('button', { name: HOTELS_TEXT.apply }).click();
  await expect(list.priceTrigger).toHaveAttribute('aria-expanded', 'true');
  await expect(list.priceReason).toBeVisible();
  await list.priceTo.fill(CORRECTED_PRICE_TO);
  await list.priceTo.press('Tab');
  await expect(list.priceReason).toHaveCount(0);
  await list.priceDialog.getByRole('button', { name: HOTELS_TEXT.apply }).click();
  await list.expectCards([catalog.bravo.name]);
  await expect(list.priceDialog).toHaveCount(0);
  expect(list.readQuery().get(ListParam.PriceFrom)).toBe('1500');
  expect(list.readQuery().get(ListParam.PriceTo)).toBe(CORRECTED_PRICE_TO);
  expect(requests.filter(request => request.path === HOTELS_LIST_PATH)).toHaveLength(2);
});

test('F-13 AC-3: an outside click leaves the price popover open until its range is fixed', async ({
  page,
  catalog,
}) => {
  const list = new HotelsPage(page);
  await list.open({ [ListParam.City]: catalog.city });
  await list.enterPrice('1500', '1000');
  await expect(list.priceReason).toBeVisible();
  await list.heading.click();
  await expect(list.priceTrigger).toHaveAttribute('aria-expanded', 'true');
  await list.priceTo.fill(CORRECTED_PRICE_TO);
  await list.priceTo.press('Tab');
  await expect(list.priceReason).toHaveCount(0);
  await expect(list.priceTrigger).toHaveAttribute('aria-expanded', 'true');
});

test('F-13 AC-3: an outside click closes the price popover while its range is right', async ({
  page,
  catalog,
}) => {
  const list = new HotelsPage(page);
  await list.open({ [ListParam.City]: catalog.city });
  await list.enterPrice('1000', '1500');
  await expect(list.priceReason).toHaveCount(0);
  await list.heading.click();
  await expect(list.priceDialog).toHaveCount(0);
});

test('F-13 AC-3: the price popover opens from the keyboard and closes on Escape', async ({
  page,
  catalog,
}) => {
  const list = new HotelsPage(page);
  await list.open({ [ListParam.City]: catalog.city });
  await list.priceTrigger.focus();
  await page.keyboard.press('Enter');
  await expect(list.priceDialog).toBeVisible();
  await expect(list.priceFrom).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(list.priceDialog).toHaveCount(0);
  await expect(list.priceTrigger).toBeFocused();
});

test('F-13 AC-3: Escape closes the popover of a wrong price range too', async ({
  page,
  catalog,
}) => {
  const list = new HotelsPage(page);
  await list.open({ [ListParam.City]: catalog.city });
  await list.enterPrice('1500', '1000');
  await expect(list.priceReason).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(list.priceDialog).toHaveCount(0);
});

test('F-13 AC-3: the amenities list opens from the keyboard and closes on Escape', async ({
  page,
  catalog,
}) => {
  const list = new HotelsPage(page);
  await list.open({ [ListParam.City]: catalog.city });
  await list.amenities.focus();
  await page.keyboard.press('Enter');
  await expect(list.amenityList).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(list.amenityList).toHaveCount(0);
});
