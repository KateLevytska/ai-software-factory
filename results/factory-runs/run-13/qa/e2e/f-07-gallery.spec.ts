import { expect, test } from '@playwright/test';
import { DesignSystemPage } from './design-system.page.ts';
import { GallerySection } from '../support/design-system-texts.ts';
import {
  LINK_BUTTON_NAMES,
  MENU_SECTION_VARIANTS,
  NAV_LINK_NAMES,
  USER_PANEL_TEXT,
} from '../support/menu-texts.ts';
import { SHELL_TEXT } from '../support/shell-texts.ts';

for (const row of MENU_SECTION_VARIANTS) {
  test(`F-07 AC-1: /design-system shows the ${row.section} section`, async ({ page }) => {
    const gallery = new DesignSystemPage(page);
    await gallery.open();
    await expect(
      gallery.locateSection(row.section).getByRole('heading', { level: 2, name: row.section })
    ).toBeVisible();
  });

  for (const variant of row.variants) {
    test(`F-07 AC-1: ${row.section} is drawn in its ${variant} variant`, async ({ page }) => {
      const gallery = new DesignSystemPage(page);
      await gallery.open();
      await expect(gallery.locateStateHeading(row.section, variant)).toHaveCount(1);
    });
  }
}

test('F-07 AC-1: the header sample of a visitor offers the sign-in link and no user icon', async ({
  page,
}) => {
  const gallery = new DesignSystemPage(page);
  await gallery.open();
  const sample = gallery.locateSection(GallerySection.Header);
  await expect(sample.getByRole('link', { name: SHELL_TEXT.signIn })).toHaveCount(1);
  await expect(sample.getByRole('button', { name: USER_PANEL_TEXT.trigger })).toHaveCount(1);
});

test('F-07 AC-1: both header samples have the logo and a menu with «Головна» and «Готелі»', async ({
  page,
}) => {
  const gallery = new DesignSystemPage(page);
  await gallery.open();
  const sample = gallery.locateSection(GallerySection.Header);
  await expect(sample.getByRole('link', { name: SHELL_TEXT.productName })).toHaveCount(2);
  await expect(sample.getByRole('navigation', { name: SHELL_TEXT.mainMenu })).toHaveCount(2);
  await expect(sample.getByRole('link', { name: NAV_LINK_NAMES.current })).toHaveCount(2);
  await expect(sample.getByRole('link', { name: NAV_LINK_NAMES.other })).toHaveCount(2);
});

test('F-07 AC-1: the current page item is marked aria-current and the other is not', async ({
  page,
}) => {
  const gallery = new DesignSystemPage(page);
  await gallery.open();
  const section = gallery.locateSection(GallerySection.NavLink);
  await expect(section.getByRole('link', { name: NAV_LINK_NAMES.current })).toHaveAttribute(
    'aria-current',
    'page'
  );
  await expect(section.getByRole('link', { name: NAV_LINK_NAMES.other })).not.toHaveAttribute(
    'aria-current',
    'page'
  );
});

for (const row of LINK_BUTTON_NAMES) {
  test(`F-07 AC-1: the ${row.variant} link button is a link named «${row.name}»`, async ({
    page,
  }) => {
    const gallery = new DesignSystemPage(page);
    await gallery.open();
    await expect(
      gallery.locateSection(GallerySection.LinkButton).getByRole('link', { name: row.name })
    ).toHaveCount(1);
  });
}

test('F-07 AC-1: the user menu panel shows the name with the role, the e-mail and its two actions', async ({
  page,
}) => {
  const gallery = new DesignSystemPage(page);
  await gallery.open();
  const panel = gallery.locateSection(GallerySection.UserMenuPanel).getByRole('menu');
  await expect(panel.getByText(USER_PANEL_TEXT.nameWithRole)).toBeVisible();
  await expect(panel.getByText(USER_PANEL_TEXT.email)).toBeVisible();
  await expect(panel.getByRole('menuitem')).toHaveText([
    USER_PANEL_TEXT.profile,
    USER_PANEL_TEXT.signOut,
  ]);
});

test('F-07 AC-1: the inline user menu panel shows the same content as a group, with a profile link and a sign-out button', async ({
  page,
}) => {
  const gallery = new DesignSystemPage(page);
  await gallery.open();
  const group = gallery
    .locateSection(GallerySection.UserMenuPanel)
    .getByRole('group', { name: USER_PANEL_TEXT.inlineGroup });
  await expect(group.getByText(USER_PANEL_TEXT.nameWithRole)).toBeVisible();
  await expect(group.getByText(USER_PANEL_TEXT.email)).toBeVisible();
  await expect(group.getByRole('link', { name: USER_PANEL_TEXT.profile })).toHaveAttribute(
    'href',
    '/profile'
  );
  await expect(group.getByRole('button', { name: USER_PANEL_TEXT.signOut })).toBeVisible();
});

test('F-07 AC-1: both mobile menu samples have a close button, the menu links and the sign-in link', async ({
  page,
}) => {
  const gallery = new DesignSystemPage(page);
  await gallery.open();
  const section = gallery.locateSection(GallerySection.MobileMenu);
  const dialogs = section.getByRole('dialog', { name: SHELL_TEXT.menuDialog });
  await expect(dialogs).toHaveCount(2);
  await expect(dialogs.getByRole('button', { name: SHELL_TEXT.closeMenu })).toHaveCount(2);
  await expect(dialogs.getByRole('link', { name: NAV_LINK_NAMES.current })).toHaveCount(2);
  await expect(dialogs.getByRole('link', { name: SHELL_TEXT.signIn })).toHaveCount(2);
});
