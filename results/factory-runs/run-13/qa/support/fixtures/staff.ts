import { AccountRole, createTestUser, readSession } from '../accounts.ts';
import { test as base } from '../fixtures.ts';
import { buildStaffToken, type StaffRoom } from '../staff-cast.ts';
import { buildTokenEmail } from '../staff.ts';

/**
 * `staff`: a new admin (test support) whose e-mail holds a word of its own (`word`), so the staff
 * page's search shows only this test's accounts, with the `made` of the test; the browser is not
 * signed in yet (the page object puts the session in).
 */
export const test = base.extend<{ staff: StaffRoom }>({
  staff: async ({ api, made }, use) => {
    const word = buildStaffToken();
    const admin = await createTestUser(api, made, {
      role: AccountRole.Admin,
      email: buildTokenEmail(word, 'admin'),
    });
    const session = readSession(admin);
    await use({ word, session, token: session.accessToken, made });
  },
});
