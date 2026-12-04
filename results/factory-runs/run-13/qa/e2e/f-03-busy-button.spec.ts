import { expect, test } from '@playwright/test';
import { DesignSystemPage } from './design-system.page.ts';
import { BUTTON_VARIANTS } from '../support/design-system-texts.ts';

for (const row of BUTTON_VARIANTS) {
  test(`F-03 AC-3: the busy ${row.variant} button is disabled and marked busy`, async ({
    page,
  }) => {
    const gallery = new DesignSystemPage(page);
    await gallery.open();
    const busy = gallery.locateButtons(row.name).last();
    await expect(busy).toBeDisabled();
    await expect(busy).toHaveAttribute('aria-busy', 'true');
  });

  test(`F-03 AC-3: the plain disabled ${row.variant} button is not marked busy`, async ({
    page,
  }) => {
    const gallery = new DesignSystemPage(page);
    await gallery.open();
    const plain = gallery.locateDisabledButtons(row.name).first();
    await expect(plain).toBeDisabled();
    await expect(plain).not.toHaveAttribute('aria-busy', 'true');
  });

  test(`F-03 AC-3: the ${row.variant} button that is not busy is enabled`, async ({ page }) => {
    const gallery = new DesignSystemPage(page);
    await gallery.open();
    const idle = gallery.locateButtons(row.name).first();
    await expect(idle).toBeEnabled();
    await expect(idle).not.toHaveAttribute('aria-busy', 'true');
  });
}
