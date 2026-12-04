import { expect, test } from '../support/fixtures/reception.ts';
import {
  buildConfirmedStay,
  RECEPTION_NEAR_DAY,
  RECEPTION_ONE_NIGHT,
  RECEPTION_PHONE,
} from '../support/reception-data.ts';
import { createStayOfNewCustomer, createVisitorStay } from '../support/desk.ts';
import { StoredStatus } from '../support/free-rooms.ts';
import { createRoom } from '../support/hotels.ts';
import { isUnder, readEdges, readLayoutWidths } from '../support/layout.ts';
import { buildLongName } from '../support/reception-texts.ts';
import { ALL_VIEWPORTS, setViewport, Viewport } from '../support/viewports.ts';

const CARDS_IN_ROW = 3;
const SUBPIXEL_PX = 1;

/** Four cards of different content: a long room name that wraps, a phone, no phone, a visitor, other states. */
async function createCardsOfDifferentContent(
  visit: Parameters<typeof createStayOfNewCustomer>[0],
  desk: Parameters<typeof createStayOfNewCustomer>[1],
  roomId: string
): Promise<void> {
  await createStayOfNewCustomer(visit, desk, {
    ...buildConfirmedStay(RECEPTION_NEAR_DAY),
    roomId,
    phone: RECEPTION_PHONE,
  });
  await createStayOfNewCustomer(visit, desk, {
    status: StoredStatus.Requested,
    fromToday: RECEPTION_NEAR_DAY + 1,
    nights: RECEPTION_ONE_NIGHT,
  });
  await createVisitorStay(visit.api, desk, {
    status: StoredStatus.NeedsCall,
    fromToday: RECEPTION_NEAR_DAY + 2,
    nights: RECEPTION_ONE_NIGHT,
  });
  await createStayOfNewCustomer(visit, desk, buildConfirmedStay(RECEPTION_NEAR_DAY + 3));
}

for (const width of ALL_VIEWPORTS) {
  test(`F-29 AC-6: at ${width} px the page does not scroll sideways`, async ({
    api,
    made,
    admin,
    frontDesk,
    page,
    reception,
  }) => {
    const longRoom = await createRoom(admin, frontDesk.hotel.id, { name: buildLongName() });
    await createCardsOfDifferentContent({ api, made }, frontDesk, longRoom.id);
    await setViewport(page, width);
    await reception.open();
    await expect(reception.cards).toHaveCount(CARDS_IN_ROW + 1);
    const widths = await readLayoutWidths(page);
    expect(widths.scrollWidth).toBeLessThanOrEqual(widths.innerWidth);
  });
}

test('F-29 AC-6: at 1280 px the three cards of a row stand side by side and have one height', async ({
  api,
  made,
  admin,
  frontDesk,
  page,
  reception,
}) => {
  const longRoom = await createRoom(admin, frontDesk.hotel.id, { name: buildLongName() });
  await createCardsOfDifferentContent({ api, made }, frontDesk, longRoom.id);
  await setViewport(page, Viewport.Desktop);
  await reception.open();
  await expect(reception.cards).toHaveCount(CARDS_IN_ROW + 1);
  const [first, second, third] = await Promise.all([
    readEdges(reception.cards.nth(0)),
    readEdges(reception.cards.nth(1)),
    readEdges(reception.cards.nth(2)),
  ]);
  for (const card of [second, third]) {
    expect(Math.abs(card.top - first.top)).toBeLessThanOrEqual(SUBPIXEL_PX);
    expect(Math.abs(card.bottom - first.bottom)).toBeLessThanOrEqual(SUBPIXEL_PX);
  }
  expect(second.left).toBeGreaterThan(first.left);
  expect(third.left).toBeGreaterThan(second.left);
});

test('F-29 AC-6: at 375 px the cards stand one under another', async ({
  api,
  made,
  admin,
  frontDesk,
  page,
  reception,
}) => {
  const longRoom = await createRoom(admin, frontDesk.hotel.id, { name: buildLongName() });
  await createCardsOfDifferentContent({ api, made }, frontDesk, longRoom.id);
  await setViewport(page, Viewport.Mobile);
  await reception.open();
  await expect(reception.cards).toHaveCount(CARDS_IN_ROW + 1);
  const first = await readEdges(reception.cards.nth(0));
  const second = await readEdges(reception.cards.nth(1));
  expect(isUnder(first, second)).toBe(true);
});
