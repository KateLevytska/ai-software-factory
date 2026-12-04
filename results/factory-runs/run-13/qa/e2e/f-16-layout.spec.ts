import type { Page } from '@playwright/test';
import { expect, test } from '../support/fixtures/browser.ts';
import { readLayoutWidths } from '../support/layout.ts';
import { setViewport, ALL_VIEWPORTS } from '../support/viewports.ts';
import { RegisterPage } from './register.page.ts';

enum RegisterState {
  Empty = 'the empty form',
  FieldErrors = 'the form with every field in error',
  CodeStep = 'the code step',
}

/** Brings the page into the state, from a fresh `/register`. */
async function openState(page: Page, state: RegisterState): Promise<void> {
  const register = new RegisterPage(page);
  if (state === RegisterState.CodeStep) {
    await register.registerUntilCode();
    return;
  }
  await register.open();
  if (state === RegisterState.FieldErrors) {
    await register.openAndLeaveEveryField();
    await expect(page.getByRole('alert').first()).toBeVisible();
  }
}

for (const width of ALL_VIEWPORTS) {
  for (const state of Object.values(RegisterState)) {
    test(`F-16 AC-7: ${state} does not scroll sideways at ${width} px`, async ({ page }) => {
      await setViewport(page, width);
      await openState(page, state);

      const widths = await readLayoutWidths(page);
      expect(widths.innerWidth).toBe(width);
      expect(widths.scrollWidth).toBeLessThanOrEqual(widths.innerWidth);
    });
  }
}
