import { expect, test } from '../support/fixtures/browser.ts';
import { buildPastedCode, CODE_CELL_COUNT } from '../support/other-fields-texts.ts';
import { CodeStepPage } from './code-step.page.ts';
import { RegisterPage } from './register.page.ts';

const MIXED_CODE = '12ab56';

test.beforeEach(async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await new RegisterPage(page).registerUntilCode();
});

test('F-05 AC-3: the code step has the configured number of cells', async ({ page }) => {
  await expect(new CodeStepPage(page).cells).toHaveCount(CODE_CELL_COUNT);
});

test('F-05 AC-3: a code pasted into the code step fills every cell and enables the action', async ({
  page,
}) => {
  const codeStep = new CodeStepPage(page);
  await expect(codeStep.submit).toBeDisabled();
  const code = buildPastedCode();
  await codeStep.enterPastedCode(code);

  await codeStep.expectCells([...code]);
  await expect(codeStep.submit).toBeEnabled();
});

test('F-05 AC-3: a pasted text with a letter is not taken by the code step', async ({ page }) => {
  const codeStep = new CodeStepPage(page);
  await codeStep.enterPastedCode(MIXED_CODE);
  await page.keyboard.type('3');

  await codeStep.expectCells(['3', ...Array<string>(CODE_CELL_COUNT - 1).fill('')]);
});
