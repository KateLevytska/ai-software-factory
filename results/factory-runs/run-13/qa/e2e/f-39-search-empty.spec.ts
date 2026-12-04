import { expect, test, type Locator } from '@playwright/test';
import { ChoicesPage } from './choices.page.ts';
import {
  ChoiceSection,
  SEARCH_GROUPS,
  SEARCH_LABEL,
  SEARCH_NOTHING_FOUND,
  SelectVariant,
} from '../support/choice-texts.ts';
import { PRODUCT_CONFIG } from '../support/product.ts';
import { convertHexToRgb } from '../support/theme.ts';

const NO_MATCH = 'zzzz';
const SECONDARY_TEXT = convertHexToRgb(PRODUCT_CONFIG.brand.colors['text-secondary']);

/** The two variants that filter: the line shows when what is typed matches no option. */
const FILTERING = [SelectVariant.Search, SelectVariant.SearchPlain] as const;

interface Look {
  readonly fontWeight: string;
  readonly paddingLeft: string;
  readonly height: number;
}

async function readLook(item: Locator): Promise<Look> {
  const box = await item.boundingBox();
  if (!box) throw new Error('the item is not on the page');
  const styles = await item.evaluate(element => {
    const computed = getComputedStyle(element);
    return { fontWeight: computed.fontWeight, paddingLeft: computed.paddingLeft };
  });
  return { ...styles, height: Math.round(box.height) };
}

test('F-39 AC-1: the gallery draws the search-empty variant with its one line', async ({
  page,
}) => {
  const choices = new ChoicesPage(page);
  await choices.open();
  await expect(
    choices.locateStateHeading(ChoiceSection.Select, SelectVariant.SearchEmpty)
  ).toHaveCount(1);
  const list = choices.locateSearchList(SelectVariant.SearchEmpty);
  await expect(list.getByText(SEARCH_NOTHING_FOUND, { exact: true })).toBeVisible();
  await expect(list.getByRole('option')).toHaveCount(1);
});

for (const variant of FILTERING) {
  test(`F-39 AC-1: the line of ${variant} is in the secondary text colour`, async ({ page }) => {
    const choices = new ChoicesPage(page);
    await choices.open();
    const list = choices.locateSearchList(variant);
    await choices.locateSearchBox(variant).fill(NO_MATCH);
    await expect(list.getByText(SEARCH_NOTHING_FOUND, { exact: true })).toHaveCSS(
      'color',
      SECONDARY_TEXT
    );
  });

  test(`F-39 AC-1: the line of ${variant} is not bold like a group heading`, async ({ page }) => {
    const choices = new ChoicesPage(page);
    await choices.open();
    const list = choices.locateSearchList(variant);
    const reference = await readLook(list.getByRole('option').first());
    await choices.locateSearchBox(variant).fill(NO_MATCH);
    const line = list.getByText(SEARCH_NOTHING_FOUND, { exact: true });
    await expect(line).toHaveCSS('font-weight', reference.fontWeight);
  });

  test(`F-39 AC-1: the line of ${variant} has the height and the left padding of an option`, async ({
    page,
  }) => {
    const choices = new ChoicesPage(page);
    await choices.open();
    const list = choices.locateSearchList(variant);
    const reference = await readLook(list.getByRole('option').first());
    await choices.locateSearchBox(variant).fill(NO_MATCH);
    const line = list.getByRole('option', { name: SEARCH_NOTHING_FOUND });
    await expect(line).toHaveCSS('padding-left', reference.paddingLeft);
    await expect.poll(async () => (await readLook(line)).height).toBe(reference.height);
  });

  test(`F-39 AC-1: the line of ${variant} cannot be chosen`, async ({ page }) => {
    const choices = new ChoicesPage(page);
    await choices.open();
    const list = choices.locateSearchList(variant);
    await choices.locateSearchBox(variant).fill(NO_MATCH);
    const line = list.getByRole('option', { name: SEARCH_NOTHING_FOUND });
    await expect(line).toHaveAttribute('aria-disabled', 'true');
    await expect(list.getByRole('option', { disabled: false })).toHaveCount(0);
  });
}

test('F-39 AC-1: pressing the line does not make it the value', async ({ page }) => {
  const choices = new ChoicesPage(page);
  await choices.open();
  const box = choices.locateSearchBox(SelectVariant.Search);
  const list = choices.locateSearchList(SelectVariant.Search);
  await box.fill(NO_MATCH);
  const line = list.getByText(SEARCH_NOTHING_FOUND, { exact: true });
  await line.click({ force: true });
  const field = choices.locateSearchField(SelectVariant.Search);
  await expect(field).not.toContainText(SEARCH_NOTHING_FOUND);
  await expect(field).toHaveText(SEARCH_LABEL);
});

test('F-39 AC-1: the line has no group heading beside it', async ({ page }) => {
  const choices = new ChoicesPage(page);
  await choices.open();
  const list = choices.locateSearchList(SelectVariant.Search);
  await choices.locateSearchBox(SelectVariant.Search).fill(NO_MATCH);
  await expect(list.getByText(SEARCH_NOTHING_FOUND, { exact: true })).toBeVisible();
  for (const group of SEARCH_GROUPS) {
    await expect(list.getByText(group, { exact: true })).toHaveCount(0);
  }
});
