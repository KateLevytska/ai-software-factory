import { AccountRole } from '../support/accounts.ts';
import { test as setup } from '../support/fixtures/browser.ts';
import { createKeptRoleUser } from '../support/roles.ts';
import { SignInPage } from '../e2e/sign-in.page.ts';

/** The roles a person signs in with (the contract's `Role`); a visitor has no session to keep. */
const SIGNED_IN_ROLES = [AccountRole.Customer, AccountRole.Receptionist, AccountRole.Admin];

// One user of each role signs in through `/login` as a person does, and the browser's state is
// saved in `.auth/<role>.json` for the design review to open the screens behind sign-in with.
for (const role of SIGNED_IN_ROLES) {
  setup(`sign in as ${role.toLowerCase()}`, async ({ page, api }) => {
    const user = await createKeptRoleUser(api, role);
    const signIn = new SignInPage(page);
    await signIn.open();
    await signIn.signIn(user);
    await signIn.waitToLeave();
    await page.context().storageState({ path: `.auth/${role.toLowerCase()}.json` });
  });
}
