import { expect, test } from '../support/fixtures/hotel-page.ts';
import { generateUnknownId } from '../support/accounts.ts';
import { buildStay } from '../support/dates.ts';
import { FOUND_WORDS, HOTEL_PAGE_TEXT, OUT_OF_WINDOW_REASON } from '../support/hotel-page-texts.ts';
import { readLayoutWidths } from '../support/layout.ts';
import { NO_ROOM_GUESTS, type Showcase } from '../support/hotel-page.ts';
import { PRODUCT_CONFIG } from '../support/product.ts';
import { ALL_VIEWPORTS, setViewport } from '../support/viewports.ts';
import { HotelPage } from './hotel-page.page.ts';

const PAGE_STATES = ['loaded with its rooms', 'with a reason at the dates', 'not found'] as const;
type State = (typeof PAGE_STATES)[number];

const OUT_OF_WINDOW_NIGHTS = 2;

for (const width of ALL_VIEWPORTS) {
  for (const state of PAGE_STATES) {
    test(`F-21 AC-7: the page ${state} does not scroll sideways at ${width} px`, async ({
      page,
      showcase,
    }) => {
      await setViewport(page, width);
      const hotelPage = new HotelPage(page);
      await openPageInState(hotelPage, state, showcase);
      const { scrollWidth, innerWidth } = await readLayoutWidths(page);
      expect(scrollWidth).toBeLessThanOrEqual(innerWidth);
    });
  }
}

async function openPageInState(
  hotelPage: HotelPage,
  state: State,
  showcase: Showcase
): Promise<void> {
  if (state === 'not found') {
    await hotelPage.open(generateUnknownId());
    await expect(hotelPage.locateHeading(HOTEL_PAGE_TEXT.notFound)).toBeVisible();
    return;
  }
  if (state === 'with a reason at the dates') {
    const far = buildStay({
      timeZone: showcase.hotel.timeZone,
      fromToday: PRODUCT_CONFIG.domain.stay.windowDays + 1,
      nights: OUT_OF_WINDOW_NIGHTS,
    });
    await hotelPage.open(showcase.hotel.id, { ...far, guests: NO_ROOM_GUESTS });
    await expect(hotelPage.locateDatesReason()).toHaveText(OUT_OF_WINDOW_REASON);
    return;
  }
  await hotelPage.open(showcase.hotel.id, { ...showcase.stay, guests: 2 });
  await hotelPage.waitForFound(FOUND_WORDS[3] ?? '');
}
