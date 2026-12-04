import { expect, test } from '../support/fixtures/browser.ts';
import { AccountRole, createTestUser, generateStrongPassword } from '../support/accounts.ts';
import { readLayoutWidths } from '../support/layout.ts';
import { ALL_VIEWPORTS, setViewport } from '../support/viewports.ts';
import { PasswordResetPage, ResetStep } from './password-reset.page.ts';

const STEPS = [ResetStep.Email, ResetStep.Code, ResetStep.Done];

for (const width of ALL_VIEWPORTS) {
  for (const step of STEPS) {
    test(`F-17 AC-4: the ${step} step does not scroll sideways at ${width} px`, async ({
      page,
      api,
      made,
    }) => {
      const user = await createTestUser(api, made, { role: AccountRole.Customer });
      await setViewport(page, width);
      await new PasswordResetPage(page).openStep(step, api, user.email);

      const widths = await readLayoutWidths(page);
      expect(widths.innerWidth).toBe(width);
      expect(widths.scrollWidth).toBeLessThanOrEqual(widths.innerWidth);
    });
  }

  test(`F-17 AC-4: the code step with its field errors does not scroll sideways at ${width} px`, async ({
    page,
    api,
    made,
  }) => {
    const user = await createTestUser(api, made, { role: AccountRole.Customer });
    await setViewport(page, width);
    const reset = new PasswordResetPage(page);
    await reset.openStep(ResetStep.Code, api, user.email);
    await reset.enterNewPassword('weak', generateStrongPassword());
    await reset.confirmation.blur();
    await expect(page.getByRole('alert')).toHaveCount(2);

    const widths = await readLayoutWidths(page);
    expect(widths.innerWidth).toBe(width);
    expect(widths.scrollWidth).toBeLessThanOrEqual(widths.innerWidth);
  });
}
