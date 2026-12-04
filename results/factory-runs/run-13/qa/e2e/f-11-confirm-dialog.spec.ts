import { expect, test } from '@playwright/test';
import { DialogsPage } from './dialogs.page.ts';
import { GallerySection } from '../support/design-system-texts.ts';
import { CLOSE_NAME, CONFIRMATIONS } from '../support/dialog-texts.ts';
import { isBeside, readEdges } from '../support/layout.ts';
import { setViewport, Viewport } from '../support/viewports.ts';

for (const row of CONFIRMATIONS) {
  test(`F-11 AC-2: the ${row.variant} confirmation asks its question`, async ({ page }) => {
    const dialogs = new DialogsPage(page);
    await dialogs.open();
    const dialog = dialogs.locateDialog(GallerySection.ConfirmDialog, row.index);
    await expect(dialog.getByText(row.question, { exact: true })).toBeVisible();
  });

  test(`F-11 AC-2: the ${row.variant} confirmation has exactly two buttons, «${row.act}» and «${row.close}», besides the ×`, async ({
    page,
  }) => {
    const dialogs = new DialogsPage(page);
    await dialogs.open();
    const dialog = dialogs.locateDialog(GallerySection.ConfirmDialog, row.index);
    await expect(dialog.getByRole('button')).toHaveCount(3);
    await expect(dialog.getByRole('button', { name: CLOSE_NAME })).toHaveCount(1);
    await expect(dialog.getByRole('button', { name: row.close, exact: true })).toHaveCount(1);
    await expect(dialog.getByRole('button', { name: row.act, exact: true })).toHaveCount(1);
  });

  test(`F-11 AC-2: in the ${row.variant} confirmation «${row.close}» stands before «${row.act}» on a desktop`, async ({
    page,
  }) => {
    const dialogs = new DialogsPage(page);
    await setViewport(page, Viewport.Desktop);
    await dialogs.open();
    const dialog = dialogs.locateDialog(GallerySection.ConfirmDialog, row.index);
    const closing = await readEdges(dialog.getByRole('button', { name: row.close, exact: true }));
    const acting = await readEdges(dialog.getByRole('button', { name: row.act, exact: true }));
    expect(isBeside(closing, acting)).toBe(true);
  });
}

test('F-11 AC-2: the cancellation confirmation closes with «Назад», not with a second «Скасувати»', async ({
  page,
}) => {
  const dialogs = new DialogsPage(page);
  await dialogs.open();
  const danger = CONFIRMATIONS[1];
  const dialog = dialogs.locateDialog(GallerySection.ConfirmDialog, danger.index);
  await expect(dialog.getByRole('button', { name: 'Скасувати', exact: true })).toHaveCount(1);
  await expect(dialog.getByRole('button', { name: danger.close, exact: true })).toBeVisible();
});

test('F-11 AC-2: the confirmation that is not a cancellation closes with «Скасувати», not «Назад»', async ({
  page,
}) => {
  const dialogs = new DialogsPage(page);
  await dialogs.open();
  const plain = CONFIRMATIONS[0];
  const dialog = dialogs.locateDialog(GallerySection.ConfirmDialog, plain.index);
  await expect(dialog.getByRole('button', { name: plain.close, exact: true })).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Назад', exact: true })).toHaveCount(0);
});

for (const row of CONFIRMATIONS) {
  test(`F-11 AC-2: pressing «${row.close}» closes the ${row.variant} confirmation`, async ({
    page,
  }) => {
    const dialogs = new DialogsPage(page);
    await dialogs.open();
    const dialog = dialogs.locateDialog(GallerySection.ConfirmDialog, row.index);
    await dialog.getByRole('button', { name: row.close, exact: true }).click();
    await expect(dialog).toBeHidden();
  });

  test(`F-11 AC-2: pressing × closes the ${row.variant} confirmation`, async ({ page }) => {
    const dialogs = new DialogsPage(page);
    await dialogs.open();
    const dialog = dialogs.locateDialog(GallerySection.ConfirmDialog, row.index);
    await dialog.getByRole('button', { name: CLOSE_NAME }).click();
    await expect(dialog).toBeHidden();
  });
}
