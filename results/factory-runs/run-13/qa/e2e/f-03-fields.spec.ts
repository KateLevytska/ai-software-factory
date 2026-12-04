import { expect, test } from '@playwright/test';
import { DesignSystemPage } from './design-system.page.ts';
import { generateStrongPassword } from '../support/accounts.ts';
import { EMAIL_HINT, FIELD_COMPONENTS, FIELD_STATES } from '../support/design-system-texts.ts';
import { readEdges } from '../support/layout.ts';
import { setViewport, Viewport } from '../support/viewports.ts';

for (const row of FIELD_COMPONENTS) {
  test(`F-03 AC-2: the error of ${row.section} is linked to its field by aria-describedby`, async ({
    page,
  }) => {
    const gallery = new DesignSystemPage(page);
    await gallery.open();
    const invalid = gallery.locateFieldsDescribedBy(row.section, row.errorText);
    await expect(invalid).toHaveCount(1);
    await expect(invalid).toHaveAttribute('aria-invalid', 'true');
    await expect(gallery.locateAlerts(row.section)).toHaveText(row.errorText);
  });

  test(`F-03 AC-2: ${row.section} keeps its accessible name in all its states`, async ({
    page,
  }) => {
    const gallery = new DesignSystemPage(page);
    await gallery.open();
    await expect(gallery.locateFields(row.section, row.label)).toHaveCount(FIELD_STATES.length);
  });
}

test('F-03 AC-2: a field without an error is described by its hint, not by an error', async ({
  page,
}) => {
  const gallery = new DesignSystemPage(page);
  await gallery.open();
  const [first] = FIELD_COMPONENTS;
  await expect(
    gallery.locateFields(first.section, first.label).first()
  ).toHaveAccessibleDescription(EMAIL_HINT);
});

test('F-03 AC-2: before any input the empty password field has no show button', async ({
  page,
}) => {
  await setViewport(page, Viewport.Desktop);
  const gallery = new DesignSystemPage(page);
  await gallery.open();
  const firstToggle = gallery.showToggles.first();
  await expect(firstToggle).toBeVisible();
  const emptyField = await readEdges(gallery.maskedFields.first());
  expect((await readEdges(firstToggle)).left).toBeGreaterThanOrEqual(emptyField.right);
});

test('F-03 AC-2: the show button appears once the password field has a value', async ({ page }) => {
  await setViewport(page, Viewport.Desktop);
  const gallery = new DesignSystemPage(page);
  await gallery.open();
  const before = await gallery.showToggles.count();
  await gallery.typeIntoMaskedField(generateStrongPassword());
  await expect(gallery.showToggles).toHaveCount(before + 1);
  const toggle = await readEdges(gallery.showToggles.first());
  const field = await readEdges(gallery.maskedFields.first());
  expect(toggle.left).toBeGreaterThanOrEqual(field.left);
  expect(toggle.right).toBeLessThanOrEqual(field.right);
});

test('F-03 AC-2: the show button goes again when the password field is emptied', async ({
  page,
}) => {
  const gallery = new DesignSystemPage(page);
  await gallery.open();
  const before = await gallery.showToggles.count();
  await gallery.typeIntoMaskedField(generateStrongPassword());
  await expect(gallery.showToggles).toHaveCount(before + 1);
  await gallery.maskedFields.first().fill('');
  await expect(gallery.showToggles).toHaveCount(before);
});

test('F-03 AC-2: the show button reveals the typed password', async ({ page }) => {
  const gallery = new DesignSystemPage(page);
  await gallery.open();
  const password = generateStrongPassword();
  await gallery.typeIntoMaskedField(password);
  await expect(gallery.maskedFields.first()).toHaveAttribute('type', 'password');
  await gallery.showToggles.first().click();
  await expect(gallery.maskedFields.first()).toHaveAttribute('type', 'text');
  await expect(gallery.maskedFields.first()).toHaveValue(password);
  await expect(gallery.hideToggles).toHaveCount(1);
});

test('F-03 AC-2: the hide button masks the password again', async ({ page }) => {
  const gallery = new DesignSystemPage(page);
  await gallery.open();
  const password = generateStrongPassword();
  await gallery.typeIntoMaskedField(password);
  await gallery.showToggles.first().click();
  await expect(gallery.maskedFields.first()).toHaveAttribute('type', 'text');
  await gallery.hideToggles.first().click();
  await expect(gallery.maskedFields.first()).toHaveAttribute('type', 'password');
  await expect(gallery.maskedFields.first()).toHaveValue(password);
  await expect(gallery.hideToggles).toHaveCount(0);
});
