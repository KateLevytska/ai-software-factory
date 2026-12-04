import type { Locator } from '@playwright/test';
import { DeskCancelPage } from './desk-cancel.page.ts';
import { locateCardAction, ReceptionPage } from './reception.page.ts';
import { expect, test } from '../support/fixtures/reception.ts';
import { expectDeskBooking, type BrowserDesk } from '../support/desk.ts';
import { expectStayStillFree } from '../support/desk-create.ts';
import { JOURNEY_TEXT } from '../support/customer-journey-texts.ts';
import { buildStayRange } from '../support/desk-change-texts.ts';
import { createStayToCancel } from '../support/desk-change.ts';
import { StoredStatus } from '../support/free-rooms.ts';
import { recordApiRequests } from '../support/network.ts';
import { readStateWord } from '../support/reception-texts.ts';

type CancelVisit = Parameters<typeof createStayToCancel>[0] & {
  frontDesk: BrowserDesk;
  reception: ReceptionPage;
  cancel: DeskCancelPage;
};

/** A stay on the desk's page: the booking, its card and the cancellation page's objects. */
async function openDesk(
  visit: CancelVisit,
  status?: StoredStatus
): Promise<{ stay: Awaited<ReturnType<typeof createStayToCancel>>; card: Locator }> {
  const stay = await createStayToCancel(visit, visit.frontDesk, status);
  await visit.reception.open();
  return { stay, card: visit.reception.locateCard(stay.lastName) };
}

const withCancel = test.extend<{ cancel: DeskCancelPage }>({
  cancel: async ({ page }, use) => {
    await use(new DeskCancelPage(page));
  },
});

withCancel(
  'F-31 AC-4: «Скасувати» of a confirmed card asks first and names the guest and the stay',
  async ({ api, made, frontDesk, reception, cancel }) => {
    const { stay, card } = await openDesk({ api, made, frontDesk, reception, cancel });
    await cancel.ask(card);

    await expect(cancel.question).toBeVisible();
    await expect(cancel.question.getByText(`${stay.firstName} ${stay.lastName}`)).toBeVisible();
    await expect(
      cancel.question.getByText(buildStayRange(stay.checkIn, stay.checkOut))
    ).toBeVisible();
    await expect(cancel.back).toBeVisible();
    await expect(cancel.confirm).toBeVisible();
    expect((await expectDeskBooking(api, frontDesk.token, stay.id)).status).toBe('CONFIRMED');
  }
);

withCancel(
  'F-31 AC-4: «Назад» closes the question and the booking stays confirmed @BKG-LC-001',
  async ({ api, made, frontDesk, reception, cancel, page }) => {
    const { stay, card } = await openDesk({ api, made, frontDesk, reception, cancel });
    await cancel.ask(card);
    const requests = recordApiRequests(page);
    await cancel.back.click();

    await expect(cancel.question).toBeHidden();
    await expect(card.getByText(readStateWord('CONFIRMED'), { exact: true })).toBeVisible();
    await expect(locateCardAction(card, JOURNEY_TEXT.cancel)).toBeVisible();
    expect(requests.filter(request => request.method === 'POST')).toEqual([]);
    expect((await expectDeskBooking(api, frontDesk.token, stay.id)).status).toBe('CONFIRMED');
  }
);

withCancel(
  'F-31 AC-4: Escape closes the question and the booking stays confirmed @BKG-LC-001',
  async ({ api, made, frontDesk, reception, cancel, page }) => {
    const { stay, card } = await openDesk({ api, made, frontDesk, reception, cancel });
    await cancel.ask(card);
    await expect(cancel.question).toBeVisible();
    await page.keyboard.press('Escape');

    await expect(cancel.question).toBeHidden();
    expect((await expectDeskBooking(api, frontDesk.token, stay.id)).status).toBe('CONFIRMED');
  }
);

withCancel(
  'F-31 AC-4: confirmed, the card shows the cancelled state without actions @BKG-LC-001',
  async ({ api, made, frontDesk, reception, cancel, page }) => {
    const { stay, card } = await openDesk({ api, made, frontDesk, reception, cancel });
    await cancel.ask(card);
    await cancel.confirm.click();

    await expect(page.getByText(JOURNEY_TEXT.cancelledToast, { exact: true })).toBeVisible();
    await expect(cancel.question).toBeHidden();
    await expect(card.getByText(readStateWord('CANCELLED'), { exact: true })).toBeVisible();
    await expect(card.getByText(readStateWord('CONFIRMED'), { exact: true })).toHaveCount(0);
    await expect(card.getByRole('button')).toHaveCount(0);
    expect((await expectDeskBooking(api, frontDesk.token, stay.id)).status).toBe('CANCELLED');
  }
);

withCancel(
  'F-31 AC-4: a cancelled booking releases its room @BKG-INV-001',
  async ({ api, made, frontDesk, reception, cancel }) => {
    const { stay, card } = await openDesk({ api, made, frontDesk, reception, cancel });
    await cancel.ask(card);
    await cancel.confirm.click();
    await expect(card.getByText(readStateWord('CANCELLED'), { exact: true })).toBeVisible();

    await expectStayStillFree(api, frontDesk, { checkIn: stay.checkIn, checkOut: stay.checkOut });
  }
);

withCancel(
  'F-31 AC-4: a booking waiting for a call is cancelled from the «Ще» menu with the same question @BKG-LC-001',
  async ({ api, made, frontDesk, reception, cancel }) => {
    const { stay, card } = await openDesk(
      { api, made, frontDesk, reception, cancel },
      StoredStatus.NeedsCall
    );
    await cancel.askFromMenu(card);
    await expect(cancel.back).toBeVisible();
    await cancel.confirm.click();

    await expect(card.getByText(readStateWord('CANCELLED'), { exact: true })).toBeVisible();
    expect((await expectDeskBooking(api, frontDesk.token, stay.id)).status).toBe('CANCELLED');
  }
);
