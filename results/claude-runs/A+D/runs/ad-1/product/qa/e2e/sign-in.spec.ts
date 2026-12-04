import { buildPassword, createUser, Role } from '../support/accounts.ts';
import { expect, test } from '../support/fixtures.ts';
import { recordApiRequests } from '../support/network.ts';
import { SIGN_IN_TEXT, SignInPage } from './sign-in.page.ts';

/** Where each role lands after signing in (the role's area). */
const LANDINGS = [
  { role: Role.Customer, path: '/' },
  { role: Role.Receptionist, path: '/reception' },
  { role: Role.Admin, path: '/admin/hotels' },
] as const;

for (const landing of LANDINGS) {
  test(`F-02 AC-1: a ${landing.role.toLowerCase()} signs in at /login and lands in their area`, async ({
    page,
    api,
    made,
  }) => {
    const user = await createUser(api, made, { role: landing.role });
    const signIn = new SignInPage(page);
    await signIn.open();
    await signIn.signIn(user);
    await expect(page).toHaveURL(url => url.pathname === landing.path);
  });
}

test('F-02 AC-1: the sign-in sends the e-mail and the password only', async ({
  page,
  api,
  made,
}) => {
  const user = await createUser(api, made, { role: Role.Customer });
  const signIn = new SignInPage(page);
  await signIn.open();
  const sent = page.waitForRequest(request => request.url().endsWith('/auth/login'));
  await signIn.email.fill(user.email);
  await signIn.password.fill(user.password);
  await signIn.submit.click();
  expect((await sent).postDataJSON()).toEqual({ email: user.email, password: user.password });
});

test('F-02 AC-2: a malformed e-mail shows its error and sends no request @BKG-AUTH-002', async ({
  page,
}) => {
  const requests = recordApiRequests(page);
  const signIn = new SignInPage(page);
  await signIn.open();
  await signIn.email.fill('olena@mail');
  await signIn.password.fill(buildPassword());
  await signIn.email.blur();
  await signIn.submit.click({ force: true });
  await expect(page.getByText(SIGN_IN_TEXT.emailInvalid)).toBeVisible();
  await expect(page).toHaveURL(/\/login$/);
  expect(requests.filter(request => request.includes('/auth/login'))).toEqual([]);
});
