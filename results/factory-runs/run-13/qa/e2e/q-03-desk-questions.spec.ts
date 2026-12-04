import { expect, type APIRequestContext, type Locator, type Page } from '@playwright/test';
import { DeskActionsPage } from './desk-actions.page.ts';
import type { ReceptionPage } from './reception.page.ts';
import type { DeskCustomer } from '../support/desk-journey.ts';
import { DeskAnswer, sendDeskAnswer } from '../support/desk-answers.ts';
import { createCustomerStay, type BrowserDesk } from '../support/desk.ts';
import { DESK_JOURNEY_TEXT } from '../support/desk-journey-texts.ts';
import { JOURNEY_TEXT } from '../support/customer-journey-texts.ts';
import { test } from '../support/fixtures/desk-journey.ts';
import { StoredStatus } from '../support/free-rooms.ts';
import { recordApiRequests } from '../support/network.ts';
import { PRODUCT_CONFIG } from '../support/product.ts';
import { readStateWord } from '../support/reception-texts.ts';

const STAY_FROM_TODAY = 20;
const OVER_STAY_FROM_TODAY = -10;
const QUESTION_STAY_NIGHTS = 2;

/** What a card of each stored booking offers a receptionist: the buttons on it and the items of its «Ще» menu. */
const OFFERS: { state: StoredStatus; fromToday: number; buttons: string[]; menu: string[] }[] = [
  {
    state: StoredStatus.Requested,
    fromToday: STAY_FROM_TODAY,
    buttons: [DESK_JOURNEY_TEXT.confirmAction],
    menu: [DESK_JOURNEY_TEXT.callMenuItem, DESK_JOURNEY_TEXT.rejectMenuItem],
  },
  {
    state: StoredStatus.NeedsCall,
    fromToday: STAY_FROM_TODAY,
    buttons: [DESK_JOURNEY_TEXT.confirmAction, DESK_JOURNEY_TEXT.changeAction],
    menu: [DESK_JOURNEY_TEXT.rejectMenuItem],
  },
  {
    state: StoredStatus.Confirmed,
    fromToday: STAY_FROM_TODAY,
    buttons: [DESK_JOURNEY_TEXT.changeAction, DESK_JOURNEY_TEXT.cancelAction],
    menu: [],
  },
];

interface QuestionVisit {
  page: Page;
  api: APIRequestContext;
  frontDesk: BrowserDesk;
  guest: DeskCustomer;
  reception: ReceptionPage;
}

/** A requested booking of the guest on the receptionist's page, whose «Відхилити з причиною» is chosen: the open question. */
async function openRejectQuestion(visit: QuestionVisit): Promise<Locator> {
  await createCustomerStay(visit.api, visit.frontDesk, {
    customerId: visit.guest.user.id,
    status: StoredStatus.Requested,
    fromToday: STAY_FROM_TODAY,
    nights: QUESTION_STAY_NIGHTS,
  });
  await visit.reception.open();
  return new DeskActionsPage(visit.page).openRejectQuestion(visit.guest.lastName);
}

for (const offer of OFFERS) {
  test(`F-30 AC-1: a ${offer.state} card offers ${offer.buttons.join(', ')} and in its menu ${offer.menu.join(', ') || 'nothing'} @BKG-LC-001`, async ({
    page,
    api,
    frontDesk,
    guest,
    reception,
  }) => {
    await createCustomerStay(api, frontDesk, {
      customerId: guest.user.id,
      status: offer.state,
      fromToday: offer.fromToday,
      nights: QUESTION_STAY_NIGHTS,
    });
    await reception.open();
    const actions = new DeskActionsPage(page);
    const answers = [
      DESK_JOURNEY_TEXT.confirmAction,
      DESK_JOURNEY_TEXT.changeAction,
      DESK_JOURNEY_TEXT.cancelAction,
    ];

    await expect(actions.locateCard(guest.lastName)).toBeVisible();
    for (const word of answers) {
      await expect(actions.locateButton(guest.lastName, word)).toHaveCount(
        offer.buttons.includes(word) ? 1 : 0
      );
    }
    if (offer.menu.length > 0) {
      await actions.openMenu(guest.lastName);
      for (const item of [DESK_JOURNEY_TEXT.callMenuItem, DESK_JOURNEY_TEXT.rejectMenuItem]) {
        await expect(page.getByRole('menuitem', { name: item })).toHaveCount(
          offer.menu.includes(item) ? 1 : 0
        );
      }
    }
  });
}

test('F-31 AC-1: a stay that is over offers neither change nor cancel @BKG-LC-002', async ({
  page,
  api,
  frontDesk,
  guest,
  reception,
}) => {
  await createCustomerStay(api, frontDesk, {
    customerId: guest.user.id,
    status: StoredStatus.Confirmed,
    fromToday: OVER_STAY_FROM_TODAY,
    nights: QUESTION_STAY_NIGHTS,
  });
  await reception.open();
  const actions = new DeskActionsPage(page);

  await expect(actions.locateCard(guest.lastName)).toBeVisible();
  await expect(actions.locateButton(guest.lastName, DESK_JOURNEY_TEXT.changeAction)).toHaveCount(0);
  await expect(actions.locateButton(guest.lastName, DESK_JOURNEY_TEXT.cancelAction)).toHaveCount(0);
});

test('F-30 AC-2: closing the question with «Скасувати» sends nothing and keeps the state @BKG-LC-001', async ({
  page,
  api,
  frontDesk,
  guest,
  reception,
}) => {
  await createCustomerStay(api, frontDesk, {
    customerId: guest.user.id,
    status: StoredStatus.Requested,
    fromToday: STAY_FROM_TODAY,
    nights: QUESTION_STAY_NIGHTS,
  });
  await reception.open();
  const requests = recordApiRequests(page);
  const actions = new DeskActionsPage(page);
  await actions.locateButton(guest.lastName, DESK_JOURNEY_TEXT.confirmAction).click();
  const question = actions.locateQuestion(DESK_JOURNEY_TEXT.confirmQuestion);

  await question.getByRole('button', { name: JOURNEY_TEXT.cancel, exact: true }).click();

  await expect(question).toBeHidden();
  await expect(
    actions.locateCard(guest.lastName).getByText(readStateWord('REQUESTED'))
  ).toBeVisible();
  expect(requests.filter(request => request.method === 'POST')).toEqual([]);
});

test('F-30 AC-3: the rejection action is disabled while the reason is empty @BKG-LC-001', async ({
  page,
  api,
  frontDesk,
  guest,
  reception,
}) => {
  const question = await openRejectQuestion({ page, api, frontDesk, guest, reception });
  const action = question.getByRole('button', {
    name: DESK_JOURNEY_TEXT.rejectAction,
    exact: true,
  });

  await expect(action).toBeDisabled();
  await question.getByRole('textbox', { name: DESK_JOURNEY_TEXT.rejectReasonLabel }).fill('x');
  await expect(action).toBeEnabled();
});

test('F-30 AC-3: the reason has a counter of its limit @BKG-LC-001', async ({
  page,
  api,
  frontDesk,
  guest,
  reception,
}) => {
  const question = await openRejectQuestion({ page, api, frontDesk, guest, reception });
  const reason = 'abc';

  await question.getByRole('textbox', { name: DESK_JOURNEY_TEXT.rejectReasonLabel }).fill(reason);

  await expect(
    question.getByText(`${reason.length} / ${PRODUCT_CONFIG.fields.longTextMaxLength}`)
  ).toBeVisible();
});

test('F-30 AC-4: an answer to a booking that has changed meanwhile shows that it changed and reads the card again @BKG-LC-001', async ({
  page,
  api,
  frontDesk,
  guest,
  reception,
}) => {
  const bookingId = await createCustomerStay(api, frontDesk, {
    customerId: guest.user.id,
    status: StoredStatus.Requested,
    fromToday: STAY_FROM_TODAY,
    nights: QUESTION_STAY_NIGHTS,
  });
  await reception.open();
  const actions = new DeskActionsPage(page);
  const card = actions.locateCard(guest.lastName);
  await expect(card.getByText(readStateWord('REQUESTED'))).toBeVisible();
  const answered = await sendDeskAnswer(api, {
    token: frontDesk.token,
    bookingId,
    answer: DeskAnswer.Confirm,
  });
  expect(answered.status()).toBe(200);

  await actions.confirm(guest.lastName);

  await expect(page.getByText(DESK_JOURNEY_TEXT.changedMeanwhile)).toBeVisible();
  await expect(card.getByText(readStateWord('CONFIRMED'))).toBeVisible();
  await expect(card.getByText(readStateWord('REQUESTED'))).toHaveCount(0);
});

test('F-31 AC-4: «Назад» closes the cancellation question and the booking stays confirmed @BKG-LC-001', async ({
  page,
  api,
  frontDesk,
  guest,
  reception,
}) => {
  await createCustomerStay(api, frontDesk, {
    customerId: guest.user.id,
    status: StoredStatus.Confirmed,
    fromToday: STAY_FROM_TODAY,
    nights: QUESTION_STAY_NIGHTS,
  });
  await reception.open();
  const requests = recordApiRequests(page);
  const actions = new DeskActionsPage(page);
  await actions.locateButton(guest.lastName, DESK_JOURNEY_TEXT.cancelAction).click();
  const question = actions.locateQuestion(DESK_JOURNEY_TEXT.cancelQuestion);

  await question.getByRole('button', { name: DESK_JOURNEY_TEXT.cancelBack, exact: true }).click();

  await expect(question).toBeHidden();
  await expect(
    actions.locateCard(guest.lastName).getByText(readStateWord('CONFIRMED'))
  ).toBeVisible();
  expect(requests.filter(request => request.method === 'POST')).toEqual([]);
});

test('F-31 AC-2: the change form opens with the booking’s hotel fixed @BKG-DESK-001 @BKG-LC-002', async ({
  page,
  api,
  frontDesk,
  guest,
  reception,
}) => {
  await createCustomerStay(api, frontDesk, {
    customerId: guest.user.id,
    status: StoredStatus.Confirmed,
    fromToday: STAY_FROM_TODAY,
    nights: QUESTION_STAY_NIGHTS,
  });
  await reception.open();
  const actions = new DeskActionsPage(page);

  await actions.locateButton(guest.lastName, DESK_JOURNEY_TEXT.changeAction).click();

  await expect(
    page.getByRole('heading', { level: 1, name: JOURNEY_TEXT.changeHeading })
  ).toBeVisible();
  await expect(page.getByText(frontDesk.hotel.name, { exact: true })).toBeVisible();
  await expect(page.getByText(DESK_JOURNEY_TEXT.pinned)).toBeVisible();
  await expect(page.getByRole('button', { name: JOURNEY_TEXT.changeHotelButton })).toHaveCount(0);
});
