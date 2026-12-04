import { expect, test } from '../support/fixtures/reception.ts';
import {
  RECEPTION_NEAR_DAY,
  RECEPTION_PHONE,
  RECEPTION_STAY_NIGHTS,
} from '../support/reception-data.ts';
import { buildStay } from '../support/dates.ts';
import { createStayOfNewCustomer, createVisitorStay, DESK_STATE_STAYS } from '../support/desk.ts';
import { StoredStatus } from '../support/free-rooms.ts';
import { isUnder, readEdges } from '../support/layout.ts';
import {
  buildGuestLine,
  buildGuestsText,
  buildStayHeading,
  RECEPTION_TEXT,
  readStateWord,
} from '../support/reception-texts.ts';

/** A test room takes one or two guests: the word of one («гість») and of two («гості»). */
const GUEST_COUNTS = [1, 2];

/** The stay the card tests of one customer look at: one night, confirmed, soon. */
const NEAR_NIGHT = {
  status: StoredStatus.Confirmed,
  fromToday: RECEPTION_NEAR_DAY,
  nights: 1,
};

for (const row of DESK_STATE_STAYS) {
  test(`F-29 AC-3: a ${row.state} card shows «${readStateWord(row.state)}» on a line of its own above the dates`, async ({
    api,
    made,
    frontDesk,
    reception,
  }) => {
    const customer = await createStayOfNewCustomer({ api, made }, frontDesk, row);
    await reception.open();
    const card = reception.locateCard(customer.lastName);
    const state = card.getByText(readStateWord(row.state), { exact: true });
    await expect(state).toBeVisible();
    const heading = card.getByRole('heading', { level: 3 });
    expect(isUnder(await readEdges(state), await readEdges(heading))).toBe(true);
  });
}

test('F-29 AC-3: a card shows the dates and the nights of the stay', async ({
  api,
  made,
  frontDesk,
  reception,
}) => {
  const stay = buildStay({
    timeZone: frontDesk.hotel.timeZone,
    fromToday: RECEPTION_NEAR_DAY,
    nights: RECEPTION_STAY_NIGHTS,
  });
  const customer = await createStayOfNewCustomer({ api, made }, frontDesk, {
    ...NEAR_NIGHT,
    nights: RECEPTION_STAY_NIGHTS,
  });
  await reception.open();
  await expect(
    reception.locateCard(customer.lastName).getByRole('heading', { level: 3 })
  ).toHaveText(buildStayHeading(stay.checkIn, stay.checkOut, RECEPTION_STAY_NIGHTS));
});

test('F-29 AC-3: a card shows the room', async ({ api, frontDesk, reception }) => {
  const visitor = await createVisitorStay(api, frontDesk, NEAR_NIGHT);
  await reception.open();
  await expect(
    reception
      .locateCard(visitor.lastName)
      .getByRole('listitem')
      .filter({ hasText: frontDesk.room.name })
  ).toHaveText(frontDesk.room.name);
});

for (const guests of GUEST_COUNTS) {
  test(`F-29 AC-3: a card shows ${guests} guests in words`, async ({
    api,
    frontDesk,
    reception,
  }) => {
    const visitor = await createVisitorStay(api, frontDesk, { ...NEAR_NIGHT, guests });
    await reception.open();
    await expect(
      reception
        .locateCard(visitor.lastName)
        .getByRole('listitem')
        .filter({ hasText: buildGuestsText(guests) })
    ).toHaveText(buildGuestsText(guests));
  });
}

test('F-29 AC-3: a card of a customer says «Клієнт» with the first and last name', async ({
  api,
  made,
  frontDesk,
  reception,
}) => {
  const customer = await createStayOfNewCustomer({ api, made }, frontDesk, NEAR_NIGHT);
  await reception.open();
  await expect(
    reception.cards.first().getByRole('listitem').filter({ hasText: RECEPTION_TEXT.customer })
  ).toHaveText(buildGuestLine(RECEPTION_TEXT.customer, customer.firstName, customer.lastName));
});

test('F-29 AC-3: a card of a visitor says «Відвідувач» with the first and last name', async ({
  api,
  frontDesk,
  reception,
}) => {
  const visitor = await createVisitorStay(api, frontDesk, NEAR_NIGHT);
  await reception.open();
  await expect(
    reception.cards.first().getByRole('listitem').filter({ hasText: RECEPTION_TEXT.visitor })
  ).toHaveText(buildGuestLine(RECEPTION_TEXT.visitor, visitor.firstName, visitor.lastName));
});

test('F-29 AC-3: the phone of a visitor is on a line of its own under the name', async ({
  api,
  frontDesk,
  reception,
}) => {
  const visitor = await createVisitorStay(api, frontDesk, NEAR_NIGHT);
  await reception.open();
  const card = reception.cards.first();
  const name = card.getByRole('listitem').filter({ hasText: RECEPTION_TEXT.visitor });
  const phone = card.getByRole('listitem').filter({ hasText: visitor.phone });
  await expect(phone).toHaveText(visitor.phone);
  expect(isUnder(await readEdges(name), await readEdges(phone))).toBe(true);
});

test('F-29 AC-3: the phone of a customer who has one is on a line of its own under the name', async ({
  api,
  made,
  frontDesk,
  reception,
}) => {
  await createStayOfNewCustomer({ api, made }, frontDesk, {
    ...NEAR_NIGHT,
    phone: RECEPTION_PHONE,
  });
  await reception.open();
  const card = reception.cards.first();
  const name = card.getByRole('listitem').filter({ hasText: RECEPTION_TEXT.customer });
  const phone = card.getByRole('listitem').filter({ hasText: RECEPTION_PHONE });
  await expect(phone).toHaveText(RECEPTION_PHONE);
  expect(isUnder(await readEdges(name), await readEdges(phone))).toBe(true);
});

test('F-29 AC-3: a customer without a phone has no phone line', async ({
  api,
  made,
  frontDesk,
  reception,
}) => {
  await createStayOfNewCustomer({ api, made }, frontDesk, NEAR_NIGHT);
  await reception.open();
  await expect(reception.cards).toHaveCount(1);
  // the room, the guests and the customer: a phone line would be a fourth
  await expect(reception.cards.first().getByRole('listitem')).toHaveCount(3);
});
