import { expect, type Locator } from '@playwright/test';
import type { ApiRequest } from './network.ts';

/** What a form's page object offers to the checks of a refused entry: the registration and the invitation both. */
export interface FormPage<Form> {
  readonly heading: Locator;
  readonly confirmation: Locator;
  open(): Promise<void>;
  enterFields(form: Form, confirmation?: string): Promise<void>;
  locateAlert(text: string): Locator;
}

/** The entry a test refuses: the form as typed, the reason the page must show, and a confirmation that differs from the password when it is given. */
export interface InvalidForm<Form> {
  form: Form;
  reason: string;
  confirmation?: string;
}

/** Fills the form, presses Enter in the last field, leaves it and waits until the page shows the reason. */
export async function submitInvalid<Form>(
  page: FormPage<Form>,
  invalid: InvalidForm<Form>
): Promise<void> {
  await page.open();
  await page.enterFields(invalid.form, invalid.confirmation);
  await page.confirmation.press('Enter');
  await page.confirmation.blur();
  await expect(page.locateAlert(invalid.reason)).toBeVisible();
}

/** The page still shows its form (and not `replacedBy`, the step that would follow a submit) and sent nothing to the API. */
export async function expectNothingSent(
  page: Pick<FormPage<unknown>, 'heading'>,
  requests: ApiRequest[],
  replacedBy?: Locator
): Promise<void> {
  await expect(page.heading).toBeVisible();
  if (replacedBy) await expect(replacedBy).toHaveCount(0);
  expect(requests).toEqual([]);
}
