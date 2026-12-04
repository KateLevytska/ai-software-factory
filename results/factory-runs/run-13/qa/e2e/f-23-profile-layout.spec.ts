import { expect, test } from '../support/fixtures/browser.ts';
import { AccountRole } from '../support/accounts.ts';
import { readLayoutWidths } from '../support/layout.ts';
import { REFUSED_FIRST_NAME, REFUSED_PHONE } from '../support/profile-texts.ts';
import { ALL_VIEWPORTS } from '../support/viewports.ts';
import { ProfilePage } from './profile.page.ts';

for (const width of ALL_VIEWPORTS) {
  test(`F-23 AC-5: a customer's profile does not scroll sideways at ${width} px`, async ({
    page,
    api,
    made,
  }) => {
    const profile = new ProfilePage(page);
    await profile.signInAndOpen({ api, made });
    await profile.openAtWidth(width);
    await expect(profile.bookingsHeading).toBeVisible();

    const { scrollWidth, innerWidth } = await readLayoutWidths(page);
    expect(innerWidth).toBe(width);
    expect(scrollWidth).toBeLessThanOrEqual(innerWidth);
  });

  test(`F-23 AC-5: an admin's profile does not scroll sideways at ${width} px`, async ({
    page,
    api,
    made,
  }) => {
    const profile = new ProfilePage(page);
    await profile.signInAndOpen({ api, made }, { role: AccountRole.Admin });
    await profile.openAtWidth(width);
    await expect(profile.save).toBeVisible();

    const { scrollWidth, innerWidth } = await readLayoutWidths(page);
    expect(innerWidth).toBe(width);
    expect(scrollWidth).toBeLessThanOrEqual(innerWidth);
  });

  test(`F-23 AC-5: the profile with field errors does not scroll sideways at ${width} px`, async ({
    page,
    api,
    made,
  }) => {
    const profile = new ProfilePage(page);
    await profile.signInAndOpen({ api, made });
    await profile.openAtWidth(width);
    await profile.enterPersonalData({ firstName: REFUSED_FIRST_NAME, phone: REFUSED_PHONE });
    await profile.phone.blur();
    await expect(page.getByRole('alert')).toHaveCount(2);
    await expect(profile.save).toBeDisabled();

    const { scrollWidth, innerWidth } = await readLayoutWidths(page);
    expect(scrollWidth).toBeLessThanOrEqual(innerWidth);
  });

  test(`F-23 AC-5: the profile with the password dialog open does not scroll sideways at ${width} px`, async ({
    page,
    api,
    made,
  }) => {
    const profile = new ProfilePage(page);
    await profile.signInAndOpen({ api, made });
    await profile.openAtWidth(width);
    await profile.openPasswordDialog();

    const { scrollWidth, innerWidth } = await readLayoutWidths(page);
    expect(scrollWidth).toBeLessThanOrEqual(innerWidth);
  });
}
