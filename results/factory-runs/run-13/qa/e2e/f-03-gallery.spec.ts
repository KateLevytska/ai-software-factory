import { expect, test } from '@playwright/test';
import { DesignSystemPage } from './design-system.page.ts';
import {
  BADGE_WORDS,
  BUTTON_VARIANTS,
  FIELD_COMPONENTS,
  FIELD_STATES,
  GALLERY_HEADING,
  GallerySection,
  ICON_NAMES,
  buildCounter,
} from '../support/design-system-texts.ts';
import { PRODUCT_CONFIG } from '../support/product.ts';

const SECTIONS = Object.values(GallerySection);
const DISABLED_STATES_SHOWN = 2; // «disabled» and «busy»: a busy button is disabled too

test('F-03 AC-1: /design-system has one h1 and no heading level is skipped', async ({ page }) => {
  const gallery = new DesignSystemPage(page);
  await gallery.open();
  await expect(gallery.heading).toHaveText(GALLERY_HEADING);
  const levels = await gallery.readHeadingLevels();
  expect(levels.filter(level => level === 1)).toHaveLength(1);
  expect(levels[0]).toBe(1);
  const jumps = levels.slice(1).filter((level, index) => level - (levels[index] ?? level) > 1);
  expect(jumps).toEqual([]);
});

for (const section of SECTIONS) {
  test(`F-03 AC-1: /design-system shows the ${section} section`, async ({ page }) => {
    const gallery = new DesignSystemPage(page);
    await gallery.open();
    await expect(
      gallery.locateSection(section).getByRole('heading', { level: 2, name: section })
    ).toBeVisible();
  });
}

for (const name of ICON_NAMES) {
  test(`F-03 AC-1: the gallery lists the icon ${name}`, async ({ page }) => {
    const gallery = new DesignSystemPage(page);
    await gallery.open();
    await expect(
      gallery
        .locateSection(GallerySection.Icon)
        .getByRole('listitem')
        .filter({ hasText: new RegExp(`^\\s*${name}\\s*$`) })
    ).toHaveCount(1);
  });

  test(`F-03 AC-1: the file of the icon ${name} is served`, async ({ page }) => {
    const response = await page.request.get(`/brand/icons/${name}.svg`);
    expect(response.status()).toBe(200);
    expect(response.headers()['content-type']).toContain('svg');
  });
}

for (const row of BUTTON_VARIANTS) {
  test(`F-03 AC-1: the ${row.variant} button is shown enabled`, async ({ page }) => {
    const gallery = new DesignSystemPage(page);
    await gallery.open();
    await expect(
      gallery
        .locateSection(GallerySection.Button)
        .getByRole('heading', { level: 3, name: row.variant, exact: true })
    ).toBeVisible();
    await expect(gallery.locateButtons(row.name).first()).toBeEnabled();
  });

  test(`F-03 AC-1: the ${row.variant} button is shown disabled and busy`, async ({ page }) => {
    const gallery = new DesignSystemPage(page);
    await gallery.open();
    await expect(gallery.locateDisabledButtons(row.name)).toHaveCount(DISABLED_STATES_SHOWN);
  });
}

for (const word of BADGE_WORDS) {
  test(`F-03 AC-1: the badge «${word}» is shown`, async ({ page }) => {
    const gallery = new DesignSystemPage(page);
    await gallery.open();
    await expect(
      gallery
        .locateSection(GallerySection.Badge)
        .getByRole('listitem')
        .filter({ hasText: new RegExp(`^\\s*${word}\\s*$`) })
    ).toHaveCount(1);
  });
}

for (const row of FIELD_COMPONENTS) {
  test(`F-03 AC-1: ${row.section} shows its five states in order`, async ({ page }) => {
    const gallery = new DesignSystemPage(page);
    await gallery.open();
    await expect(gallery.locateSection(row.section).getByRole('heading', { level: 3 })).toHaveText(
      FIELD_STATES
    );
  });

  test(`F-03 AC-1: ${row.section} shows exactly one error state`, async ({ page }) => {
    const gallery = new DesignSystemPage(page);
    await gallery.open();
    await expect(gallery.locateAlerts(row.section)).toHaveCount(1);
    await expect(gallery.locateFields(row.section, row.label).nth(3)).toHaveAttribute(
      'aria-invalid',
      'true'
    );
  });

  test(`F-03 AC-1: ${row.section} shows exactly one disabled state`, async ({ page }) => {
    const gallery = new DesignSystemPage(page);
    await gallery.open();
    await expect(gallery.locateDisabledFields(row.section)).toHaveCount(1);
  });

  test(`F-03 AC-1: the filled ${row.section} holds a value and the empty one none`, async ({
    page,
  }) => {
    const gallery = new DesignSystemPage(page);
    await gallery.open();
    const fields = gallery.locateFields(row.section, row.label);
    await expect(fields.nth(0)).toHaveValue('');
    await expect(fields.nth(1)).not.toHaveValue('');
  });
}

test('F-03 AC-1: the empty text area counts 0 of the limit', async ({ page }) => {
  const gallery = new DesignSystemPage(page);
  await gallery.open();
  await expect(
    gallery
      .locateSection(GallerySection.TextArea)
      .getByText(buildCounter(0), { exact: true })
      .first()
  ).toBeVisible();
});

test('F-03 AC-1: the text area counts the characters typed into it', async ({ page }) => {
  const gallery = new DesignSystemPage(page);
  await gallery.open();
  const typed = 'x'.repeat(10);
  await gallery.locateFields(GallerySection.TextArea, 'Коментар').first().fill(typed);
  await expect(
    gallery
      .locateSection(GallerySection.TextArea)
      .getByText(buildCounter(typed.length), { exact: true })
  ).toBeVisible();
});

test('F-03 AC-1: the text area takes the limit and refuses the character after it', async ({
  page,
}) => {
  const gallery = new DesignSystemPage(page);
  await gallery.open();
  const limit = PRODUCT_CONFIG.fields.longTextMaxLength;
  const atLimit = 'x'.repeat(limit);
  const area = gallery.locateFields(GallerySection.TextArea, 'Коментар').first();
  await area.fill(atLimit);
  await expect(area).toHaveValue(atLimit);
  await area.press('y');
  await expect(area).toHaveValue(atLimit);
  await expect(
    gallery.locateSection(GallerySection.TextArea).getByText(buildCounter(limit), { exact: true })
  ).toBeVisible();
});
