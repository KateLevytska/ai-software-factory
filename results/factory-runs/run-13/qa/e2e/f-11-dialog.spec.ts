import { expect, test } from '@playwright/test';
import { DialogsPage } from './dialogs.page.ts';
import { GallerySection } from '../support/design-system-texts.ts';
import {
  CLOSE_NAME,
  CONFIRMATIONS,
  DIALOG_CANCEL,
  DIALOG_CONTENT,
  DIALOG_SAVE,
  DIALOG_TITLE,
  DIALOG_VARIANTS,
  DIALOG_WIDTH_PX,
  WIDTH_TOLERANCE_PX,
} from '../support/dialog-texts.ts';
import { isBeside, isUnder, readEdges } from '../support/layout.ts';
import { setViewport, Viewport } from '../support/viewports.ts';

const ALL_DIALOGS = [
  ...DIALOG_VARIANTS.map(row => ({ section: GallerySection.Dialog, ...row, title: DIALOG_TITLE })),
  ...CONFIRMATIONS.map(row => ({ section: GallerySection.ConfirmDialog, ...row })),
];

for (const row of ALL_DIALOGS) {
  test(`F-11 AC-3: the ${row.section} ${row.variant} dialog is named by its heading`, async ({
    page,
  }) => {
    const dialogs = new DialogsPage(page);
    await dialogs.open();
    const dialog = dialogs.locateDialog(row.section, row.index);
    await expect(dialog).toHaveAccessibleName(row.title);
    await expect(dialog.getByRole('heading', { level: 2, name: row.title })).toBeVisible();
    await expect(dialog).toHaveAttribute('aria-modal', 'true');
  });

  test(`F-11 AC-1: the ${row.section} ${row.variant} dialog has a close button named «${CLOSE_NAME}»`, async ({
    page,
  }) => {
    const dialogs = new DialogsPage(page);
    await dialogs.open();
    await expect(
      dialogs.locateDialog(row.section, row.index).getByRole('button', { name: CLOSE_NAME })
    ).toHaveCount(1);
  });
}

for (const row of DIALOG_VARIANTS) {
  test(`F-11 AC-1: the ${row.variant} dialog shows its content and its two footer buttons`, async ({
    page,
  }) => {
    const dialogs = new DialogsPage(page);
    await dialogs.open();
    const dialog = dialogs.locateDialog(GallerySection.Dialog, row.index);
    await expect(dialog.getByText(DIALOG_CONTENT, { exact: true })).toBeVisible();
    await expect(dialog.getByRole('button', { name: DIALOG_CANCEL })).toBeVisible();
    await expect(dialog.getByRole('button', { name: DIALOG_SAVE })).toBeVisible();
  });

  test(`F-11 AC-1: the ${row.variant} dialog is ${DIALOG_WIDTH_PX[row.variant]} px wide on a desktop`, async ({
    page,
  }) => {
    const dialogs = new DialogsPage(page);
    await setViewport(page, Viewport.Desktop);
    await dialogs.open();
    const edges = await readEdges(dialogs.locateDialog(GallerySection.Dialog, row.index));
    expect(Math.abs(edges.right - edges.left - DIALOG_WIDTH_PX[row.variant])).toBeLessThanOrEqual(
      WIDTH_TOLERANCE_PX
    );
  });
}

test('F-11 AC-1: on a desktop the first footer button stands left of the second', async ({
  page,
}) => {
  const dialogs = new DialogsPage(page);
  await setViewport(page, Viewport.Desktop);
  await dialogs.open();
  const dialog = dialogs.locateDialog(GallerySection.Dialog, 0);
  const first = await readEdges(dialog.getByRole('button', { name: DIALOG_CANCEL }));
  const second = await readEdges(dialog.getByRole('button', { name: DIALOG_SAVE }));
  expect(isBeside(first, second)).toBe(true);
});

test('F-11 AC-1: on a phone the first footer button goes last, under the second', async ({
  page,
}) => {
  const dialogs = new DialogsPage(page);
  await setViewport(page, Viewport.Mobile);
  await dialogs.open();
  const dialog = dialogs.locateDialog(GallerySection.Dialog, 0);
  const first = await readEdges(dialog.getByRole('button', { name: DIALOG_CANCEL }));
  const second = await readEdges(dialog.getByRole('button', { name: DIALOG_SAVE }));
  expect(isUnder(second, first)).toBe(true);
});

for (const row of ALL_DIALOGS) {
  test(`F-11 AC-1: the ${row.section} ${row.variant} dialog fits a phone's width`, async ({
    page,
  }) => {
    const dialogs = new DialogsPage(page);
    await setViewport(page, Viewport.Mobile);
    await dialogs.open();
    const edges = await readEdges(dialogs.locateDialog(row.section, row.index));
    expect(edges.left).toBeGreaterThanOrEqual(0);
    expect(edges.right).toBeLessThanOrEqual(Viewport.Mobile);
  });
}
