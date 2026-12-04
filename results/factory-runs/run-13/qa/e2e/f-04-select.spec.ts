import { expect, test } from '@playwright/test';
import { ChoicesPage } from './choices.page.ts';
import {
  CHOICE_LABELS,
  ChoiceSection,
  ChoiceState,
  PLAIN_OPTIONS,
  SEARCH_CITIES,
  SEARCH_GROUPS,
  SEARCH_HOTELS,
  SEARCH_LABEL,
  SEARCH_NOTHING_FOUND,
  SELECT_OPTIONS,
  SelectVariant,
} from '../support/choice-texts.ts';

const SEARCH_ALL_OPTIONS = [...SEARCH_CITIES, ...SEARCH_HOTELS];
const [YAREMCHE = '', LVIV = ''] = SEARCH_CITIES;
const [YAREMCHE_HOTEL = '', LVIV_HOTEL = ''] = SEARCH_HOTELS;
const FIRST = 0;
const LAST = SELECT_OPTIONS.length - 1;

test('F-04 AC-2: the search lists every city and hotel before anything is typed', async ({
  page,
}) => {
  const choices = new ChoicesPage(page);
  await choices.open();
  const list = choices.locateSearchList(SelectVariant.Search);
  await expect(list.getByRole('option')).toHaveText(SEARCH_ALL_OPTIONS);
});

test('F-04 AC-2: typing a city narrows the options to the matches', async ({ page }) => {
  const choices = new ChoicesPage(page);
  await choices.open();
  const list = choices.locateSearchList(SelectVariant.Search);
  await choices.locateSearchBox(SelectVariant.Search).fill('ярем');
  await expect(list.getByRole('option')).toHaveText([YAREMCHE, YAREMCHE_HOTEL]);
  await expect(list.getByRole('option', { name: LVIV })).toHaveCount(0);
  await expect(list.getByRole('option', { name: LVIV_HOTEL })).toHaveCount(0);
});

test('F-04 AC-2: typing a hotel narrows the options and drops the heading of an empty group', async ({
  page,
}) => {
  const choices = new ChoicesPage(page);
  await choices.open();
  const list = choices.locateSearchList(SelectVariant.Search);
  await choices.locateSearchBox(SelectVariant.Search).fill('Lodge');
  await expect(list.getByRole('option')).toHaveText([YAREMCHE_HOTEL]);
  await expect(list.getByText(SEARCH_GROUPS[1] ?? '', { exact: true })).toBeVisible();
  await expect(list.getByText(SEARCH_GROUPS[0] ?? '', { exact: true })).toHaveCount(0);
});

test('F-04 AC-2: clearing the typed text brings every option back', async ({ page }) => {
  const choices = new ChoicesPage(page);
  await choices.open();
  const list = choices.locateSearchList(SelectVariant.Search);
  const box = choices.locateSearchBox(SelectVariant.Search);
  await box.fill('Lodge');
  await expect(list.getByRole('option')).toHaveCount(1);
  await box.fill('');
  await expect(list.getByRole('option')).toHaveText(SEARCH_ALL_OPTIONS);
});

test('F-04 AC-2: the search of a plain list narrows it too', async ({ page }) => {
  const choices = new ChoicesPage(page);
  await choices.open();
  const list = choices.locateSearchList(SelectVariant.SearchPlain);
  await expect(list.getByRole('option')).toHaveText(PLAIN_OPTIONS);
  await choices.locateSearchBox(SelectVariant.SearchPlain).fill('Kyiv');
  await expect(list.getByRole('option')).toHaveText(['Europe/Kyiv']);
});

test('F-04 AC-2: a text that matches no option leaves only the line that says so, with nothing to choose', async ({
  page,
}) => {
  const choices = new ChoicesPage(page);
  await choices.open();
  const list = choices.locateSearchList(SelectVariant.Search);
  await choices.locateSearchBox(SelectVariant.Search).fill('zzzz');
  await expect(list.getByText(SEARCH_NOTHING_FOUND)).toBeVisible();
  await expect(list.getByRole('option', { disabled: false })).toHaveCount(0);
});

test('F-04 AC-2: a typed text that is no option is not taken as the value', async ({ page }) => {
  const choices = new ChoicesPage(page);
  await choices.open();
  const typed = 'zzzz';
  const list = choices.locateSearchList(SelectVariant.Search);
  await choices.locateSearchBox(SelectVariant.Search).fill(typed);
  await expect(list.getByText(SEARCH_NOTHING_FOUND)).toBeVisible();
  await page.keyboard.press('Enter');
  const field = choices.locateSearchField(SelectVariant.Search);
  await expect(field).not.toContainText(typed);
  await expect(field).toHaveText(SEARCH_LABEL);
});

test('F-04 AC-2: choosing an option of the list makes it the value and closes the list', async ({
  page,
}) => {
  const choices = new ChoicesPage(page);
  await choices.open();
  const list = await choices.openList(ChoiceSection.Select);
  const field = choices.locateField(ChoiceSection.Select, ChoiceState.Empty);
  await expect(list.getByRole('option')).toHaveText(SELECT_OPTIONS);
  await list.getByRole('option', { name: SELECT_OPTIONS[LAST] }).click();
  await expect(field).toHaveText(SELECT_OPTIONS[LAST] ?? '');
  await expect(field).toHaveAttribute('aria-expanded', 'false');
});

test('F-04 AC-2: the arrow key opens the select and Escape closes it', async ({ page }) => {
  const choices = new ChoicesPage(page);
  await choices.open();
  const field = choices.locateField(ChoiceSection.Select, ChoiceState.Empty);
  await field.focus();
  await expect(field).toHaveAttribute('aria-expanded', 'false');
  const before = await choices.countLists();
  await choices.sendKeys(['ArrowDown']);
  await expect(field).toHaveAttribute('aria-expanded', 'true');
  const list = await choices.waitForOpenedList(before);
  await expect(list.getByRole('option').first()).toBeVisible();
  await choices.sendKeys(['Escape']);
  await expect(field).toHaveAttribute('aria-expanded', 'false');
  await expect(field).toHaveText(CHOICE_LABELS[ChoiceSection.Select]);
});

test('F-04 AC-2: the arrow keys and Enter choose an option of the select', async ({ page }) => {
  const choices = new ChoicesPage(page);
  await choices.open();
  const field = choices.locateField(ChoiceSection.Select, ChoiceState.Empty);
  await field.focus();
  const before = await choices.countLists();
  await choices.sendKeys(['ArrowDown']);
  await expect(field).toHaveAttribute('aria-expanded', 'true');
  const list = await choices.waitForOpenedList(before);
  await expect(list.getByRole('option').first()).toBeVisible();
  await choices.sendKeys(['ArrowDown', 'ArrowDown', 'Enter']);
  await expect(field).toHaveAttribute('aria-expanded', 'false');
  await expect(field).toHaveText(SELECT_OPTIONS[FIRST + 1] ?? '');
});
