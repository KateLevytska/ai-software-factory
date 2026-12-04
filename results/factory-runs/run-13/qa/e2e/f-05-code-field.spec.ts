import { expect, test } from '@playwright/test';
import { DesignSystemPage } from './design-system.page.ts';
import { GallerySection } from '../support/design-system-texts.ts';
import {
  buildPastedCode,
  CODE_CELL_COUNT,
  CODE_ERROR_TEXT,
  CodeState,
} from '../support/other-fields-texts.ts';

const CODE_STATES = Object.values(CodeState).filter(
  (state): state is CodeState => typeof state === 'number'
);
const PASTE = 'ControlOrMeta+V';
const EMPTY_CELLS = Array.from({ length: CODE_CELL_COUNT }, () => '');

for (const state of CODE_STATES) {
  test(`F-05 AC-3: the code field in state ${CodeState[state]} has ${CODE_CELL_COUNT} cells`, async ({
    page,
  }) => {
    const gallery = new DesignSystemPage(page);
    await gallery.open();
    await expect(gallery.locateCodeCells(state)).toHaveCount(CODE_CELL_COUNT);
  });
}

test('F-05 AC-3: a digit typed into a cell moves the focus to the next cell', async ({ page }) => {
  const gallery = new DesignSystemPage(page);
  await gallery.open();
  await gallery.locateCodeCells(CodeState.Empty).first().focus();
  await page.keyboard.type('48');
  await expect(gallery.locateCodeCells(CodeState.Empty).nth(2)).toBeFocused();
  await expect
    .poll(() => gallery.readCodeCells(CodeState.Empty))
    .toEqual(['4', '8', ...EMPTY_CELLS.slice(2)]);
});

test('F-05 AC-3: a letter typed into a cell is not taken', async ({ page }) => {
  const gallery = new DesignSystemPage(page);
  await gallery.open();
  await gallery.locateCodeCells(CodeState.Empty).first().focus();
  await page.keyboard.type('x');
  await page.keyboard.type('7');
  await expect
    .poll(() => gallery.readCodeCells(CodeState.Empty))
    .toEqual(['7', ...EMPTY_CELLS.slice(1)]);
});

test('F-05 AC-3: a pasted code fills every cell', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const gallery = new DesignSystemPage(page);
  await gallery.open();
  const code = buildPastedCode();
  await page.evaluate(text => navigator.clipboard.writeText(text), code);
  await gallery.locateCodeCells(CodeState.Empty).first().focus();
  await page.keyboard.press(PASTE);
  await expect.poll(() => gallery.readCodeCells(CodeState.Empty)).toEqual([...code]);
});

test('F-05 AC-3: a pasted text with a letter is not taken', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const gallery = new DesignSystemPage(page);
  await gallery.open();
  await page.evaluate(text => navigator.clipboard.writeText(text), '12ab56');
  await gallery.locateCodeCells(CodeState.Empty).first().focus();
  await page.keyboard.press(PASTE);
  await page.keyboard.type('3');
  await expect
    .poll(() => gallery.readCodeCells(CodeState.Empty))
    .toEqual(['3', ...EMPTY_CELLS.slice(1)]);
});

test('F-05 AC-3: a pasted code longer than the cells fills them with its first digits', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const gallery = new DesignSystemPage(page);
  await gallery.open();
  const code = buildPastedCode();
  await page.evaluate(text => navigator.clipboard.writeText(text), `${code}1234`);
  await gallery.locateCodeCells(CodeState.Empty).first().focus();
  await page.keyboard.press(PASTE);
  await expect.poll(() => gallery.readCodeCells(CodeState.Empty)).toEqual([...code]);
});

test('F-05 AC-1: the code field in error shows its message', async ({ page }) => {
  const gallery = new DesignSystemPage(page);
  await gallery.open();
  await expect(gallery.locateAlerts(GallerySection.CodeField)).toHaveText(CODE_ERROR_TEXT);
});

test('F-05 AC-1: every cell of the code field in error is marked invalid', async ({ page }) => {
  const gallery = new DesignSystemPage(page);
  await gallery.open();
  await expect
    .poll(() => gallery.readCodeAttributes(CodeState.Error, 'aria-invalid'))
    .toEqual(EMPTY_CELLS.map(() => 'true'));
});

test('F-05 AC-1: every cell of the disabled code field is disabled', async ({ page }) => {
  const gallery = new DesignSystemPage(page);
  await gallery.open();
  await expect(
    gallery.locateCode(CodeState.Disabled).getByRole('textbox', { disabled: true })
  ).toHaveCount(CODE_CELL_COUNT);
});
