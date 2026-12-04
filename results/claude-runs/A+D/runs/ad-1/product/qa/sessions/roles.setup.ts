// The role sessions of the design review: one signed-in browser state per role in .auth/.
// These users are kept for the photos (not cleaned up); the sweep removes them by their domain.
import { test as setup } from '@playwright/test';
import { createUser, Role } from '../support/accounts.ts';
import { startMade } from '../support/cleanup.ts';
import { SignInPage } from '../e2e/sign-in.page.ts';
import { readApiUrl } from '../support/fixtures.ts';

for (const role of [Role.Customer, Role.Receptionist, Role.Admin]) {
  setup(`sign in as ${role.toLowerCase()}`, async ({ page, playwright }) => {
    const api = await playwright.request.newContext({ baseURL: readApiUrl() });
    const user = await createUser(api, startMade(), { role });
    const signIn = new SignInPage(page);
    await signIn.open();
    await signIn.signIn(user);
    await page.context().storageState({ path: `.auth/${role.toLowerCase()}.json` });
    await api.dispose();
  });
}
