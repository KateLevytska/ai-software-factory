import { ANSWER_FORMS, REJECT_FORM } from '../support/desk-answers-texts.ts';
import { readStateWord } from '../support/reception-texts.ts';
import { DeskAnswer, createGuestBooking } from '../support/desk-answers.ts';
import { expect, test } from '../support/fixtures/desk-browser.ts';
import { StoredStatus } from '../support/free-rooms.ts';

const ASK_CALL = ANSWER_FORMS[DeskAnswer.RequestCall];

test('F-30 AC-1: a REQUESTED card offers «Підтвердити» and a «Ще» menu @BKG-DESK-001', async ({
  openDesk,
}) => {
  const { desk, booking } = await openDesk(StoredStatus.Requested);
  await expect(desk.locateConfirmButton(booking)).toBeVisible();
  await expect(desk.locateMoreButton(booking)).toBeVisible();
});

test('F-30 AC-1: the «Ще» menu of a REQUESTED card holds exactly «Попросити зателефонувати» and «Відхилити з причиною» @BKG-LC-001', async ({
  openDesk,
}) => {
  const { desk, booking } = await openDesk(StoredStatus.Requested);
  await desk.locateMoreButton(booking).click();
  await expect(desk.locateMenu().getByRole('menuitem')).toHaveText([
    ASK_CALL.menuItem ?? '',
    REJECT_FORM.menuItem ?? '',
  ]);
});

test('F-30 AC-1: a NEEDS_CALL card offers «Підтвердити» @BKG-LC-001', async ({ openDesk }) => {
  const { desk, booking } = await openDesk(StoredStatus.NeedsCall);
  await expect(desk.locateConfirmButton(booking)).toBeVisible();
});

test('F-30 AC-1: the menu of a NEEDS_CALL card offers «Відхилити з причиною» and no second request for a call @BKG-LC-001', async ({
  openDesk,
}) => {
  const { desk, booking } = await openDesk(StoredStatus.NeedsCall);
  await desk.locateMoreButton(booking).click();
  const menu = desk.locateMenu();
  await expect(
    menu.getByRole('menuitem', { name: REJECT_FORM.menuItem ?? '', exact: true })
  ).toBeVisible();
  await expect(menu.getByRole('menuitem', { name: ASK_CALL.menuItem ?? '' })).toHaveCount(0);
});

test('F-30 AC-1: a CONFIRMED card offers no «Підтвердити» @BKG-LC-001', async ({ openDesk }) => {
  const { desk, booking } = await openDesk(StoredStatus.Confirmed);
  await expect(desk.locateState(booking, readStateWord('CONFIRMED'))).toBeVisible();
  await expect(desk.locateConfirmButton(booking)).toHaveCount(0);
});

test('F-30 AC-1: a CONFIRMED card has no menu to reject it or to ask for a call @BKG-LC-001', async ({
  openDesk,
}) => {
  const { desk, booking } = await openDesk(StoredStatus.Confirmed);
  await expect(desk.locateState(booking, readStateWord('CONFIRMED'))).toBeVisible();
  await expect(desk.locateMoreButton(booking)).toHaveCount(0);
});

test('F-30 AC-1: a booking of another hotel is not on the desk, so it offers no answer @BKG-AUTH-001', async ({
  openDesk,
  api,
  made,
  otherDesk,
}) => {
  const foreign = await createGuestBooking({ api, made }, otherDesk, {
    status: StoredStatus.Requested,
  });
  const { desk, booking } = await openDesk(StoredStatus.Requested);
  await expect(desk.locateConfirmButton(booking)).toBeVisible(); // the list has loaded
  await expect(desk.locateBookingCard(foreign)).toHaveCount(0);
});
