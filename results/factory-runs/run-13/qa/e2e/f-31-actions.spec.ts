import { DeskChangePage } from './desk-change.page.ts';
import { locateCardAction } from './reception.page.ts';
import { expect, test } from '../support/fixtures/reception.ts';
import {
  DeskAction,
  createStayOfNewCustomer,
  DESK_STATE_STAYS,
  expectDeskBooking,
} from '../support/desk.ts';
import { StoredStatus } from '../support/free-rooms.ts';
import { JOURNEY_TEXT } from '../support/customer-journey-texts.ts';
import { DESK_CHANGE_TEXT } from '../support/desk-change-texts.ts';

/** Where a card of each state has «Скасувати»: on the card, in its «Ще» menu or nowhere (reception.md §5). */
enum CancelPlace {
  Card = 'card',
  Menu = 'menu',
  None = 'none',
}

const DESK_CARD_ACTIONS = new Map<string, { change: boolean; cancel: CancelPlace }>([
  ['REQUESTED', { change: false, cancel: CancelPlace.None }],
  ['NEEDS_CALL', { change: true, cancel: CancelPlace.Menu }],
  ['CONFIRMED', { change: true, cancel: CancelPlace.Card }],
  ['REJECTED', { change: false, cancel: CancelPlace.None }],
  ['CANCELLED', { change: false, cancel: CancelPlace.None }],
  ['COMPLETED', { change: false, cancel: CancelPlace.None }],
  ['IN_PROGRESS', { change: false, cancel: CancelPlace.None }],
]);

/** The stays of the desk's states, each with the actions its card has. */
const ROWS = DESK_STATE_STAYS.map(stay => ({
  stay,
  expected: DESK_CARD_ACTIONS.get(stay.state) ?? { change: false, cancel: CancelPlace.None },
}));

for (const { stay: row, expected } of ROWS) {
  test(`F-31 AC-1: a ${row.state} card ${expected.change ? 'has' : 'has no'} «${JOURNEY_TEXT.change}» as the API's actions say @BKG-LC-001`, async ({
    api,
    made,
    frontDesk,
    reception,
  }) => {
    const customer = await createStayOfNewCustomer({ api, made }, frontDesk, row);
    const booking = await expectDeskBooking(api, frontDesk.token, customer.id);
    expect(booking.actions.includes(DeskAction.Change)).toBe(expected.change);
    await reception.open();
    const card = reception.locateCard(customer.lastName);
    await expect(card).toBeVisible();
    await expect(locateCardAction(card, JOURNEY_TEXT.change)).toHaveCount(expected.change ? 1 : 0);
  });

  test(`F-31 AC-1: a ${row.state} card ${expected.cancel === CancelPlace.None ? 'has no' : `has, ${expected.cancel === CancelPlace.Card ? 'on the card' : 'in «Ще»'},`} «${JOURNEY_TEXT.cancel}» as the API's actions say @BKG-LC-001`, async ({
    api,
    made,
    frontDesk,
    reception,
    page,
  }) => {
    const customer = await createStayOfNewCustomer({ api, made }, frontDesk, row);
    const booking = await expectDeskBooking(api, frontDesk.token, customer.id);
    expect(booking.actions.includes(DeskAction.Cancel)).toBe(expected.cancel !== CancelPlace.None);
    await reception.open();
    const card = reception.locateCard(customer.lastName);
    await expect(card).toBeVisible();
    await expect(locateCardAction(card, JOURNEY_TEXT.cancel)).toHaveCount(
      expected.cancel === CancelPlace.Card ? 1 : 0
    );
    const more = card.getByRole('button', { name: DESK_CHANGE_TEXT.moreActions });
    const inMenu = page.getByRole('menuitem', { name: JOURNEY_TEXT.cancel });
    if ((await more.count()) > 0) {
      await more.click();
      await expect(page.getByRole('menuitem').first()).toBeVisible();
    }
    await expect(inMenu).toHaveCount(expected.cancel === CancelPlace.Menu ? 1 : 0);
  });
}

test('F-31 AC-1: «Змінити» of a card opens the change page of that booking', async ({
  api,
  made,
  frontDesk,
  reception,
  page,
}) => {
  const customer = await createStayOfNewCustomer({ api, made }, frontDesk, {
    status: StoredStatus.Confirmed,
    fromToday: 10,
    nights: 1,
  });
  await reception.open();
  await new DeskChangePage(page).openFromCard(reception.locateCard(customer.lastName));
  await expect(page).toHaveURL(new RegExp(`/reception/bookings/${customer.id}/change$`));
});
