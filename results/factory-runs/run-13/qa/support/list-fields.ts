import type { Page } from '@playwright/test';

/** Opens a list field of a form by its name, types a filter when the list has one and presses the option. */
export async function chooseFromList(
  page: Page,
  choice: { field: string; option: string; filter?: string }
): Promise<void> {
  await page.getByRole('combobox', { name: choice.field }).click();
  if (choice.filter) await page.keyboard.type(choice.filter);
  await page.getByRole('option', { name: choice.option, exact: true }).click();
}
