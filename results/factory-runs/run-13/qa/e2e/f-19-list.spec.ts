import { expect } from '@playwright/test';
import { HotelsPage } from './hotels.page.ts';
import { test } from '../support/fixtures/hotels-list.ts';
import { buildFoundPattern, HOTELS_TEXT, ListParam } from '../support/hotels-list-texts.ts';
import { PRODUCT_CONFIG } from '../support/product.ts';

const HOTELS_PAGE_SIZE = PRODUCT_CONFIG.domain.pages.hotels;
const SECOND_PAGE = '2';

test('F-19 AC-1: a visitor without a session sees a page of hotels', async ({ page, bigCity }) => {
  const list = new HotelsPage(page);
  await list.open({ [ListParam.City]: bigCity.city });
  await expect(list.cards).toHaveCount(HOTELS_PAGE_SIZE);
  await expect(page.getByRole('link', { name: HOTELS_TEXT.signInLink })).toBeVisible();
  await list.expectCards(bigCity.hotels.slice(0, HOTELS_PAGE_SIZE).map(hotel => hotel.name));
});

test('F-19 AC-1: the total is written in words', async ({ page, bigCity }) => {
  const list = new HotelsPage(page);
  await list.open({ [ListParam.City]: bigCity.city });
  await expect(list.found).toHaveText(buildFoundPattern(bigCity.hotels.length, 'готелів'));
});

const PLURALS = [
  { total: 5, words: 'готелів', priceTo: undefined },
  { total: 2, words: 'готелі', priceTo: '2000' },
  { total: 1, words: 'готель', priceTo: '1000' },
] as const;

for (const row of PLURALS) {
  test(`F-19 AC-1: ${row.total} hotels are counted as «${row.words}» @BKG-RES-002`, async ({
    page,
    catalog,
  }) => {
    const list = new HotelsPage(page);
    await list.open({
      [ListParam.City]: catalog.city,
      ...(row.priceTo ? { [ListParam.PriceTo]: row.priceTo } : {}),
    });
    await expect(list.found).toHaveText(buildFoundPattern(row.total, row.words));
    await expect(list.cards).toHaveCount(row.total);
  });
}

test('F-19 AC-1: the pages are numbered and the second page holds the rest @BKG-RES-002', async ({
  page,
  bigCity,
}) => {
  const list = new HotelsPage(page);
  await list.open({ [ListParam.City]: bigCity.city });
  await expect(list.pager.getByRole('button', { name: 'Сторінка 1' })).toBeVisible();
  await expect(list.pager.getByRole('button', { name: 'Сторінка 3' })).toHaveCount(0);
  await list.pager.getByRole('button', { name: 'Сторінка 2' }).click();
  await list.expectCards(bigCity.hotels.slice(HOTELS_PAGE_SIZE).map(hotel => hotel.name));
  expect(list.readQuery().get(ListParam.Page)).toBe(SECOND_PAGE);
});
