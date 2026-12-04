import { expect, test } from '../support/fixtures/browser.ts';
import { generateStrongPassword } from '../support/accounts.ts';
import { buildInvitationForm } from '../support/invitation.ts';
import { expectNothingSent, submitInvalid } from '../support/invalid-form.ts';
import { recordApiRequests } from '../support/network.ts';
import { CODE_CELL_COUNT, CODE_ERROR_TEXT } from '../support/other-fields-texts.ts';
import { UNMET_REQUIREMENTS } from '../support/password-requirements.ts';
import { EMAIL_TOO_LONG, REGISTER_NAME_FIELDS, REGISTER_TEXT } from '../support/register-texts.ts';
import {
  buildEmailAtLength,
  INVALID_PERSON_NAMES,
  LONGEST_EMAIL,
  MALFORMED_EMAILS,
  VALID_PERSON_NAMES,
  WEAK_PASSWORDS,
} from '../support/registration.ts';
import { InvitationPage } from './invitation.page.ts';

test('F-18 AC-2: the empty form shows no reason and its action is disabled', async ({ page }) => {
  const invitation = new InvitationPage(page);
  await invitation.open();

  await expect(invitation.submit).toBeDisabled();
  await expect(page.getByRole('alert')).toHaveCount(0);
});

for (const row of MALFORMED_EMAILS) {
  test(`F-18 AC-2: an e-mail that ${row.name} shows its error and sends no request @BKG-AUTH-002`, async ({
    page,
  }) => {
    const requests = recordApiRequests(page);
    const reason = row.email.length > LONGEST_EMAIL ? EMAIL_TOO_LONG : REGISTER_TEXT.emailInvalid;
    const invitation = new InvitationPage(page);
    await submitInvalid(invitation, {
      form: buildInvitationForm({ email: row.email }),
      reason,
    });

    await expect(invitation.email).toHaveAttribute('aria-invalid', 'true');
    await expectNothingSent(invitation, requests);
  });
}

test(`F-18 AC-2: an e-mail of exactly ${LONGEST_EMAIL} characters is accepted @BKG-AUTH-002`, async ({
  page,
}) => {
  const email = buildEmailAtLength(LONGEST_EMAIL);
  expect(email).toHaveLength(LONGEST_EMAIL);
  const invitation = new InvitationPage(page);
  await invitation.open();
  await invitation.enterFields(buildInvitationForm({ email }));

  await expect(invitation.submit).toBeEnabled();
  await expect(page.getByRole('alert')).toHaveCount(0);
});

for (const field of REGISTER_NAME_FIELDS) {
  const key = field.label === REGISTER_TEXT.firstNameLabel ? 'firstName' : 'lastName';
  for (const row of INVALID_PERSON_NAMES) {
    test(`F-18 AC-2: a ${field.label} that ${row.name} shows its error and sends no request`, async ({
      page,
    }) => {
      const requests = recordApiRequests(page);
      const invitation = new InvitationPage(page);
      await submitInvalid(invitation, {
        form: buildInvitationForm({ [key]: row.build() }),
        reason: row.name === 'is empty' ? field.required : field.rule,
      });

      await expect(page.getByRole('alert')).toHaveCount(1);
      await expectNothingSent(invitation, requests);
    });
  }

  for (const row of VALID_PERSON_NAMES) {
    test(`F-18 AC-2: a ${field.label} of ${row.name} is accepted`, async ({ page }) => {
      const invitation = new InvitationPage(page);
      await invitation.open();
      await invitation.enterFields(buildInvitationForm({ [key]: row.build() }));

      await expect(invitation.submit).toBeEnabled();
      await expect(page.getByRole('alert')).toHaveCount(0);
    });
  }
}

for (const [index, row] of WEAK_PASSWORDS.entries()) {
  test(`F-18 AC-2: a password that ${row.name} shows its error and sends no request @BKG-AUTH-003`, async ({
    page,
  }) => {
    const requests = recordApiRequests(page);
    const invitation = new InvitationPage(page);
    await submitInvalid(invitation, {
      form: buildInvitationForm({ password: row.build() }),
      reason: REGISTER_TEXT.strengthReason,
    });

    await expect(invitation.password).toHaveAttribute('aria-invalid', 'true');
    await invitation.expectRequirementsUnmet(UNMET_REQUIREMENTS[index] ?? []);
    await expectNothingSent(invitation, requests);
  });
}

test('F-18 AC-2: a different confirmation shows its error and sends no request', async ({
  page,
}) => {
  const requests = recordApiRequests(page);
  const invitation = new InvitationPage(page);
  await submitInvalid(invitation, {
    form: buildInvitationForm(),
    reason: REGISTER_TEXT.confirmationMismatch,
    confirmation: generateStrongPassword(),
  });

  await expect(invitation.confirmation).toHaveAttribute('aria-invalid', 'true');
  await expectNothingSent(invitation, requests);
});

test('F-18 AC-2: a valid e-mail and a strong password show no error and enable the action @BKG-AUTH-002 @BKG-AUTH-003', async ({
  page,
}) => {
  const invitation = new InvitationPage(page);
  await invitation.open();
  await invitation.enterFields(buildInvitationForm());

  await expect(invitation.submit).toBeEnabled();
  await expect(page.getByRole('alert')).toHaveCount(0);
});

test(`F-18 AC-2: a code of ${CODE_CELL_COUNT - 1} digits shows its error, disables the action and sends no request`, async ({
  page,
}) => {
  const requests = recordApiRequests(page);
  const invitation = new InvitationPage(page);
  await invitation.open();
  const form = buildInvitationForm();
  await invitation.enterFields({ ...form, code: form.code.slice(0, CODE_CELL_COUNT - 1) });
  await invitation.confirmation.press('Enter');
  await invitation.confirmation.blur();

  await expect(invitation.locateAlert(CODE_ERROR_TEXT)).toBeVisible();
  await expect(invitation.codeStep.cells.first()).toHaveAttribute('aria-invalid', 'true');
  await expect(invitation.submit).toBeDisabled();
  await expectNothingSent(invitation, requests);
});
