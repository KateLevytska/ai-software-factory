import { expect, test } from '../support/fixtures/hotel-page.ts';
import { DATE_APPLY } from '../support/choice-texts.ts';
import { ROOMS_ANY_WORDS, ROOMS_WORDS, UNIT_WORD_PATTERN } from '../support/hotel-page-texts.ts';
import { PRODUCT_CONFIG } from '../support/product.ts';
import { setViewport, Viewport } from '../support/viewports.ts';
import { HotelPage, Stepper, StepperStep } from './hotel-page.page.ts';

const SHORT_DESKTOP_HEIGHT_PX = 480;
const PHONE_HEIGHT_PX = 667;
const PRESSES_TO_LAST_BUCKET = 3;
const LAST_BUCKET = '3+';
const DAYS_TO_PICK = 2;

for (const bucket of PRODUCT_CONFIG.domain.stay.roomsBuckets) {
  test(`F-43 AC-1: the rooms filter reads «${ROOMS_WORDS[bucket]}» for bucket ${bucket}`, async ({
    page,
    showcase,
  }) => {
    const hotelPage = new HotelPage(page);
    await hotelPage.open(showcase.hotel.id, { ...showcase.stay, guests: 2, rooms: bucket });
    const value = hotelPage.locateStepperValue(Stepper.Rooms);
    await expect(value).toHaveText(ROOMS_WORDS[bucket] ?? '');
    await expect(value).not.toContainText(UNIT_WORD_PATTERN);
  });
}

test('F-43 AC-1: the rooms filter reads «Усі кімнати» while no bucket is chosen', async ({
  page,
  showcase,
}) => {
  const hotelPage = new HotelPage(page);
  await hotelPage.open(showcase.hotel.id, { ...showcase.stay, guests: 2 });
  const value = hotelPage.locateStepperValue(Stepper.Rooms);
  await expect(value).toHaveText(ROOMS_ANY_WORDS);
  await expect(value).not.toContainText(UNIT_WORD_PATTERN);
});

test('F-43 AC-1: stepping the rooms filter up reaches «3+ кімнат»', async ({ page, showcase }) => {
  const hotelPage = new HotelPage(page);
  await hotelPage.open(showcase.hotel.id, { ...showcase.stay, guests: 2 });
  for (let press = 0; press < PRESSES_TO_LAST_BUCKET; press += 1) {
    await hotelPage.chooseStepperStep(Stepper.Rooms, StepperStep.More);
  }
  const value = hotelPage.locateStepperValue(Stepper.Rooms);
  await expect(value).toHaveText(ROOMS_WORDS[LAST_BUCKET] ?? '');
  await expect(value).not.toContainText(UNIT_WORD_PATTERN);
});

const CALENDAR_VIEWPORTS = [
  { name: 'desktop', width: Viewport.Desktop, height: undefined },
  { name: 'a short desktop window', width: Viewport.Desktop, height: SHORT_DESKTOP_HEIGHT_PX },
  { name: 'a phone', width: Viewport.Mobile, height: PHONE_HEIGHT_PX },
] as const;

for (const row of CALENDAR_VIEWPORTS) {
  test(`F-43 AC-2: the last days of the calendar can be chosen on ${row.name}`, async ({
    page,
    showcase,
  }) => {
    await setViewport(page, row.width, row.height);
    const hotelPage = new HotelPage(page);
    await hotelPage.open(showcase.hotel.id);
    await expect(hotelPage.dates).toHaveValue('');
    const panel = await hotelPage.openDatesPanel();
    await hotelPage.showNextMonth(panel);
    // Each press scrolls with the wheel as a person does, then presses where the control lies: one
    // clipped by an ancestor never reaches the viewport, one under the footer gets no press.
    const days = hotelPage.locateNumberedDays(panel);
    await hotelPage.chooseByMouse(days.nth(-DAYS_TO_PICK));
    await hotelPage.chooseByMouse(days.last());
    await hotelPage.chooseByMouse(panel.getByRole('button', { name: DATE_APPLY }));
    await expect(panel).toBeHidden();
    await expect(hotelPage.dates).not.toHaveValue('');
  });
}
