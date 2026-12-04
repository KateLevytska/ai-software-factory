import { expect, test } from '@playwright/test';
import { PhotosPage } from './photos.page.ts';
import {
  QUEUE_ACCEPT_HINT,
  QUEUE_ADD_NAME,
  QUEUE_EMPTY_HINT,
  QUEUE_MAIN_WORD,
  QUEUE_PROGRESS_NAME,
  QUEUE_ROWS,
  buildMoveDownName,
  buildMoveUpName,
  buildQueueErrorText,
  buildQueueLimitText,
} from '../support/photos-texts.ts';

const ROW_COUNT = 3;
const ROW_BUTTONS = 3;

test('F-12 AC-3: the queue lists each photo with its name', async ({ page }) => {
  const photos = new PhotosPage(page);
  await photos.open();
  await expect(photos.queueRows).toHaveCount(ROW_COUNT);
  await expect(photos.locateQueueRow(QUEUE_ROWS.main.name)).toBeVisible();
  await expect(photos.locateQueueRow(QUEUE_ROWS.uploading.name)).toBeVisible();
  await expect(photos.locateQueueRow(QUEUE_ROWS.failed.name)).toBeVisible();
});

test('F-12 AC-3: a photo ready to save shows its size and the first is the main one', async ({
  page,
}) => {
  const photos = new PhotosPage(page);
  await photos.open();
  await expect(photos.locateQueueRow(QUEUE_ROWS.main.name)).toContainText(
    `${QUEUE_ROWS.main.size} · ${QUEUE_MAIN_WORD}`
  );
  await expect(photos.queue.getByText(QUEUE_MAIN_WORD)).toHaveCount(1);
});

test('F-12 AC-3: an uploading photo shows its progress', async ({ page }) => {
  const photos = new PhotosPage(page);
  await photos.open();
  const bar = photos.locateQueueRow(QUEUE_ROWS.uploading.name).getByRole('progressbar', {
    name: QUEUE_PROGRESS_NAME,
  });
  await expect(bar).toHaveAttribute('aria-valuenow', QUEUE_ROWS.uploading.progress);
  await expect(bar).toHaveAttribute('aria-valuemin', '0');
  await expect(bar).toHaveAttribute('aria-valuemax', '100');
});

test('F-12 AC-3: a refused photo shows its own error with the limit from the product settings', async ({
  page,
}) => {
  const photos = new PhotosPage(page);
  await photos.open();
  await expect(photos.locateQueueRow(QUEUE_ROWS.failed.name).getByRole('alert')).toHaveText(
    buildQueueErrorText()
  );
});

test('F-12 AC-3: the error and the progress belong to their own photos only', async ({ page }) => {
  const photos = new PhotosPage(page);
  await photos.open();
  await expect(photos.queue.getByRole('alert')).toHaveCount(1);
  await expect(photos.queue.getByRole('progressbar')).toHaveCount(1);
  await expect(photos.locateQueueRow(QUEUE_ROWS.main.name).getByRole('alert')).toHaveCount(0);
  await expect(photos.locateQueueRow(QUEUE_ROWS.failed.name).getByRole('progressbar')).toHaveCount(
    0
  );
});

test('F-12 AC-3: the main photo cannot move up, and it can move down', async ({ page }) => {
  const photos = new PhotosPage(page);
  await photos.open();
  await expect(
    photos.queue.getByRole('button', { name: buildMoveUpName(QUEUE_ROWS.main.name) })
  ).toBeDisabled();
  await expect(
    photos.queue.getByRole('button', { name: buildMoveDownName(QUEUE_ROWS.main.name) })
  ).toBeEnabled();
});

test('F-12 AC-3: a photo ready to save has up, down and remove buttons', async ({ page }) => {
  const photos = new PhotosPage(page);
  await photos.open();
  await expect(photos.locateQueueRow(QUEUE_ROWS.main.name).getByRole('button')).toHaveCount(
    ROW_BUTTONS
  );
});

for (const row of Object.values(QUEUE_ROWS)) {
  test(`F-12 AC-3: ${row.name} has its own remove button`, async ({ page }) => {
    const photos = new PhotosPage(page);
    await photos.open();
    await expect(photos.locateRemoveButton(row.name)).toBeVisible();
  });
}

test('F-12 AC-3: the queue has one remove button per photo and no more', async ({ page }) => {
  const photos = new PhotosPage(page);
  await photos.open();
  await expect(photos.locateRemoveButtons()).toHaveCount(ROW_COUNT);
});

test('F-12 AC-3: the keyboard reaches the move down button of the main photo after «Додати фото»', async ({
  page,
}) => {
  const photos = new PhotosPage(page);
  await photos.open();
  await photos.queueAdd.focus();
  await page.keyboard.press('Tab');
  await expect(
    photos.queue.getByRole('button', { name: buildMoveDownName(QUEUE_ROWS.main.name) })
  ).toBeFocused();
});

test('F-12 AC-1: the queue offers «Додати фото» with the accepted formats and the limit', async ({
  page,
}) => {
  const photos = new PhotosPage(page);
  await photos.open();
  await expect(photos.queue.getByText(QUEUE_ADD_NAME).first()).toBeVisible();
  await expect(
    photos.queue.getByText(`${QUEUE_ACCEPT_HINT}, ${buildQueueLimitText()}`).first()
  ).toBeVisible();
});

test('F-12 AC-1: the empty queue shows its hint and adds no photo row', async ({ page }) => {
  const photos = new PhotosPage(page);
  await photos.open();
  await expect(photos.queue.getByText(QUEUE_EMPTY_HINT)).toBeVisible();
  await expect(photos.queueRows).toHaveCount(ROW_COUNT);
});
