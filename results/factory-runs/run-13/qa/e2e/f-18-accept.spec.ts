import { mergeTests } from '@playwright/test';
import { expect, test as browser } from '../support/fixtures/browser.ts';
import { test as hotels } from '../support/fixtures/hotels.ts';
import { AccountStatus, signIn } from '../support/accounts.ts';
import { buildPersonName, ROLE_WORD } from '../support/header-texts.ts';
import { buildLetterToken } from '../support/hotels.ts';
import { createInvitation, INVITED_LANDINGS } from '../support/invitation.ts';
import { readAccountStatus } from '../support/staff-status.ts';
import { HeaderPage } from './header.page.ts';
import { InvitationPage } from './invitation.page.ts';

const test = mergeTests(browser, hotels);

for (const row of INVITED_LANDINGS) {
  test(`F-18 AC-1: an invited ${row.role} who accepts lands on ${row.landing} @BKG-STAFF-001`, async ({
    page,
    api,
    desk,
  }) => {
    const form = await createInvitation(api, desk, { role: row.role });
    const invitation = new InvitationPage(page);
    await invitation.open();
    await invitation.accept(form);

    await expect(page).toHaveURL(row.landing);
    await expect(invitation.heading).toHaveCount(0);
  });

  test(`F-18 AC-1: an invited ${row.role} who accepts is signed in under the name they entered @BKG-STAFF-001`, async ({
    page,
    api,
    desk,
  }) => {
    const name = buildPersonName(buildLetterToken());
    const form = await createInvitation(api, desk, { role: row.role, overrides: name });
    const invitation = new InvitationPage(page);
    await invitation.open();
    await invitation.accept(form);
    await expect(page).toHaveURL(row.landing);

    const header = new HeaderPage(page);
    await header.openUserMenu();
    await expect(
      header.locateMenuLine(`${name.firstName} ${name.lastName} (${ROLE_WORD[row.role]})`)
    ).toBeVisible();
    await expect(header.locateMenuLine(form.email)).toBeVisible();
  });

  test(`F-18 AC-1: the ${row.role} who accepted is active and signs in with the password they set @BKG-STAFF-001`, async ({
    page,
    api,
    desk,
  }) => {
    const form = await createInvitation(api, desk, { role: row.role });
    const invitation = new InvitationPage(page);
    await invitation.open();
    await invitation.accept(form);
    await expect(page).toHaveURL(row.landing);

    const session = await signIn(api, form.email, form.password);
    expect(session.user.role).toBe(row.role);
    expect(session.user.firstName).toBe(form.firstName);
    expect(session.user.lastName).toBe(form.lastName);
    await expect
      .poll(() => readAccountStatus(api, desk.token, session.user))
      .toBe(AccountStatus.Active);
  });
}
