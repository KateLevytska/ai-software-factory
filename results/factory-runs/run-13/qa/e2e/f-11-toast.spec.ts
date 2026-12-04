import { expect, test } from '@playwright/test';
import { DialogsPage } from './dialogs.page.ts';
import { CLOSE_NAME, TOASTS } from '../support/dialog-texts.ts';

for (const row of TOASTS) {
  test(`F-11 AC-1: the ${row.variant} toast announces itself as ${row.role} with its title and detail`, async ({
    page,
  }) => {
    const dialogs = new DialogsPage(page);
    await dialogs.open();
    const toast = dialogs.locateToast(row.role);
    await expect(toast).toHaveCount(1);
    await expect(toast.getByText(row.title, { exact: true })).toBeVisible();
    await expect(toast.getByText(row.detail, { exact: true })).toBeVisible();
  });

  test(`F-11 AC-1: the ${row.variant} toast has a close button named «${CLOSE_NAME}»`, async ({
    page,
  }) => {
    const dialogs = new DialogsPage(page);
    await dialogs.open();
    await expect(
      dialogs.locateToast(row.role).getByRole('button', { name: CLOSE_NAME })
    ).toHaveCount(1);
  });
}
