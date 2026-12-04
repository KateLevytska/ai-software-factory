import { expect, test } from '@playwright/test';
import { readCanvasColour, readTextSurface } from '../support/surfaces.ts';
import { REGISTER_TEXT } from '../support/register-texts.ts';
import { SIGN_IN_TEXT } from '../support/sign-in-texts.ts';
import { AppRoute } from '../support/routes.ts';
import { MIN_TEXT_CONTRAST, measureContrast } from '../support/theme.ts';
import { ALL_VIEWPORTS, setViewport } from '../support/viewports.ts';

/**
 * The empty fields of the pages that lie on the photo and its scrim: the word in each (the field's label,
 * overlaid on the empty input) must read on white (D-14: the field lies on canvas, DEF-DS-05).
 */
const SCRIM_FIELDS = [
  { route: AppRoute.Login, kind: 'text field', label: SIGN_IN_TEXT.emailLabel },
  { route: AppRoute.Login, kind: 'password field', label: SIGN_IN_TEXT.maskedLabel },
  { route: AppRoute.Register, kind: 'text field', label: REGISTER_TEXT.firstNameLabel },
  { route: AppRoute.Register, kind: 'text field', label: REGISTER_TEXT.lastNameLabel },
  { route: AppRoute.Register, kind: 'text field', label: REGISTER_TEXT.emailLabel },
  { route: AppRoute.Register, kind: 'password field', label: REGISTER_TEXT.maskedLabel },
  { route: AppRoute.Register, kind: 'password field', label: REGISTER_TEXT.confirmationLabel },
] as const;

for (const width of ALL_VIEWPORTS) {
  for (const row of SCRIM_FIELDS) {
    const title = `at ${width} px the word in the empty ${row.route} ${row.kind} «${row.label}»`;

    test(`F-41 AC-1: ${title} lies on the canvas colour`, async ({ page }) => {
      await setViewport(page, width);
      await page.goto(row.route);
      // The field's label also names its input for assistive technology (sr-only); the visible word is the last of them.
      const word = page.getByText(row.label, { exact: true }).last();
      await expect(word).toBeVisible();
      const canvas = await readCanvasColour(page);
      await expect.poll(async () => (await readTextSurface(word)).background).toBe(canvas);
    });

    test(`F-41 AC-1: ${title} reads on white at WCAG AA`, async ({ page }) => {
      await setViewport(page, width);
      await page.goto(row.route);
      const word = page.getByText(row.label, { exact: true }).last();
      await expect(word).toBeVisible();
      await expect
        .poll(async () => {
          const surface = await readTextSurface(word);
          return measureContrast(surface.text, surface.background) >= MIN_TEXT_CONTRAST;
        })
        .toBe(true);
    });
  }
}
