import { expect, test } from '../support/fixtures/browser.ts';
import { generateStrongPassword } from '../support/accounts.ts';
import { expectNothingSent, submitInvalid } from '../support/invalid-form.ts';
import { recordApiRequests } from '../support/network.ts';
import { expectRequirementsUnmet, UNMET_REQUIREMENTS } from '../support/password-requirements.ts';
import { EMAIL_TOO_LONG, REGISTER_NAME_FIELDS, REGISTER_TEXT } from '../support/register-texts.ts';
import {
  buildEmailAtLength,
  buildRegistration,
  INVALID_PERSON_NAMES,
  LONGEST_EMAIL,
  MALFORMED_EMAILS,
  VALID_PERSON_NAMES,
  WEAK_PASSWORDS,
} from '../support/registration.ts';
import { CodeStepPage } from './code-step.page.ts';
import { RegisterPage } from './register.page.ts';

test('F-16 AC-2: the empty form shows no reason and its action is disabled', async ({ page }) => {
  const register = new RegisterPage(page);
  await register.open();

  await expect(register.submit).toBeDisabled();
  await expect(page.getByRole('alert')).toHaveCount(0);
});

for (const row of MALFORMED_EMAILS) {
  test(`F-16 AC-2: an e-mail that ${row.name} shows its error and sends no request @BKG-AUTH-002`, async ({
    page,
  }) => {
    const requests = recordApiRequests(page);
    const reason = row.email.length > LONGEST_EMAIL ? EMAIL_TOO_LONG : REGISTER_TEXT.emailInvalid;
    const register = new RegisterPage(page);
    await submitInvalid(register, {
      form: buildRegistration({ email: row.email }),
      reason,
    });

    await expect(register.email).toHaveAttribute('aria-invalid', 'true');
    await expectNothingSent(register, requests, new CodeStepPage(page).heading);
  });
}

test(`F-16 AC-2: an e-mail of exactly ${LONGEST_EMAIL} characters is accepted @BKG-AUTH-002`, async ({
  page,
}) => {
  const email = buildEmailAtLength(LONGEST_EMAIL);
  expect(email).toHaveLength(LONGEST_EMAIL);
  const register = new RegisterPage(page);
  await register.open();
  await register.enterFields(buildRegistration({ email }));

  await expect(register.submit).toBeEnabled();
  await expect(page.getByRole('alert')).toHaveCount(0);
});

for (const field of REGISTER_NAME_FIELDS) {
  const key = field.label === REGISTER_TEXT.firstNameLabel ? 'firstName' : 'lastName';
  for (const row of INVALID_PERSON_NAMES) {
    test(`F-16 AC-2: a ${field.label} that ${row.name} shows its error and sends no request`, async ({
      page,
    }) => {
      const requests = recordApiRequests(page);
      const register = new RegisterPage(page);
      await submitInvalid(register, {
        form: buildRegistration({ [key]: row.build() }),
        reason: row.name === 'is empty' ? field.required : field.rule,
      });

      await expect(page.getByRole('alert')).toHaveCount(1);
      await expectNothingSent(register, requests, new CodeStepPage(page).heading);
    });
  }

  for (const row of VALID_PERSON_NAMES) {
    test(`F-16 AC-2: a ${field.label} of ${row.name} is accepted`, async ({ page }) => {
      const register = new RegisterPage(page);
      await register.open();
      await register.enterFields(buildRegistration({ [key]: row.build() }));

      await expect(register.submit).toBeEnabled();
      await expect(page.getByRole('alert')).toHaveCount(0);
    });
  }
}

for (const [index, row] of WEAK_PASSWORDS.entries()) {
  test(`F-16 AC-2: a password that ${row.name} shows its error, marks what is missing and sends no request @BKG-AUTH-003`, async ({
    page,
  }) => {
    const requests = recordApiRequests(page);
    const register = new RegisterPage(page);
    await submitInvalid(register, {
      form: buildRegistration({ password: row.build() }),
      reason: REGISTER_TEXT.strengthReason,
    });

    await expectRequirementsUnmet(register.requirements, UNMET_REQUIREMENTS[index] ?? []);
    await expectNothingSent(register, requests, new CodeStepPage(page).heading);
  });
}

test('F-16 AC-2: a different confirmation shows its error and sends no request', async ({
  page,
}) => {
  const requests = recordApiRequests(page);
  const register = new RegisterPage(page);
  await submitInvalid(register, {
    form: buildRegistration(),
    reason: REGISTER_TEXT.confirmationMismatch,
    confirmation: generateStrongPassword(),
  });

  await expect(register.confirmation).toHaveAttribute('aria-invalid', 'true');
  await expectNothingSent(register, requests, new CodeStepPage(page).heading);
});

test(`F-16 AC-2: a valid e-mail and a strong password show no error and enable the action @BKG-AUTH-002 @BKG-AUTH-003`, async ({
  page,
}) => {
  const register = new RegisterPage(page);
  await register.open();
  await register.enterFields(buildRegistration());

  await expect(register.submit).toBeEnabled();
  await expect(page.getByRole('alert')).toHaveCount(0);
  await expectRequirementsUnmet(register.requirements, []);
});
