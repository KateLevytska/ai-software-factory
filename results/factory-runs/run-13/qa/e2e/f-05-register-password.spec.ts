import { expect, test } from '../support/fixtures/browser.ts';
import { generateStrongPassword } from '../support/accounts.ts';
import { REQUIREMENT_ITEMS, STRENGTH_LEVELS } from '../support/other-fields-texts.ts';
import { RegisterPage } from './register.page.ts';

/** A password of the registration form for each strength the meter names, in the order of STRENGTH_LEVELS. */
const PASSWORDS_BY_STRENGTH = [
  { word: STRENGTH_LEVELS[0].word, build: () => 'a'.repeat(3) },
  { word: STRENGTH_LEVELS[1].word, build: () => `A${'b'.repeat(2)}` },
  { word: STRENGTH_LEVELS[2].word, build: () => generateStrongPassword() },
];

test('F-05 AC-3: the registration form lists the requirements, none marked before a password', async ({
  page,
}) => {
  const register = new RegisterPage(page);
  await register.open();

  await register.expectRequirementsUnmet([...REQUIREMENT_ITEMS.keys()]);
});

for (const row of PASSWORDS_BY_STRENGTH) {
  test(`F-05 AC-3: the registration form names the strength «${row.word}»`, async ({ page }) => {
    const register = new RegisterPage(page);
    await register.open();
    await register.password.fill(row.build());

    await expect(register.locateStrengthWord(row.word)).toBeVisible();
  });
}
