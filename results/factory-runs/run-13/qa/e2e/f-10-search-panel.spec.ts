import { expect, test, type Locator } from '@playwright/test';
import { SearchStatesPage } from './search-states.page.ts';
import { CHOICE_ERRORS, ChoiceSection } from '../support/choice-texts.ts';
import { isBeside, isUnder, readEdges, type Edges } from '../support/layout.ts';
import {
  DATES_PLACEHOLDER,
  GUESTS_DEFAULT_TEXT,
  ROOMS_AFTER_MORE_TEXT,
  ROOMS_DEFAULT_TEXT,
  SEARCH_FIELD_NAMES,
  SEARCH_SAMPLE_NAMES,
  SearchSample,
  STEPPER_LESS,
  STEPPER_MORE,
} from '../support/search-states-texts.ts';
import { setViewport, Viewport } from '../support/viewports.ts';

type Place = (first: Edges, second: Edges) => boolean;

const VARIANT_ROWS = [
  { variant: 'default', sample: SearchSample.Default },
  { variant: 'rooms', sample: SearchSample.Rooms },
] as const;

/** Where each control stands against the one before it: beside it from the desktop, under it on a phone. */
const PLACES = [
  { width: Viewport.Desktop, words: 'in one row', place: isBeside },
  { width: Viewport.Mobile, words: 'one under another', place: isUnder },
] as const;

async function readPlaces(controls: Locator[], place: Place): Promise<boolean[]> {
  const edges = await Promise.all(controls.map(control => readEdges(control)));
  return edges.slice(1).map((next, index) => place(edges[index] as Edges, next));
}

test('F-10 AC-1: the gallery draws four search forms', async ({ page }) => {
  const states = new SearchStatesPage(page);
  await states.open();
  await expect(states.searchForms).toHaveCount(SEARCH_SAMPLE_NAMES.length);
});

test('F-10 AC-1: the default search has the destination chosen from a list', async ({ page }) => {
  const states = new SearchStatesPage(page);
  await states.open();
  const lists = page.getByRole('listbox');
  const before = await lists.count();
  await states.locateDestination(SearchSample.Default).click();
  await expect(lists).toHaveCount(before + 1);
});

test('F-10 AC-1: the default search has the stay dates with their placeholder', async ({
  page,
}) => {
  const states = new SearchStatesPage(page);
  await states.open();
  await expect(states.locateDates(SearchSample.Default)).toHaveAttribute(
    'placeholder',
    DATES_PLACEHOLDER
  );
});

test('F-10 AC-1: the default search has the guests stepper at its first value', async ({
  page,
}) => {
  const states = new SearchStatesPage(page);
  await states.open();
  await expect(states.locateStepper(SearchSample.Default, SEARCH_FIELD_NAMES.guests)).toContainText(
    GUESTS_DEFAULT_TEXT
  );
});

test('F-10 AC-1: the default search has «Знайти» enabled and not busy', async ({ page }) => {
  const states = new SearchStatesPage(page);
  await states.open();
  const action = states.locateAction(SearchSample.Default);
  await expect(action).toBeEnabled();
  await expect(action).not.toHaveAttribute('aria-busy', 'true');
});

test('F-10 AC-1: the default search has neither the rooms stepper nor the category', async ({
  page,
}) => {
  const states = new SearchStatesPage(page);
  await states.open();
  await expect(states.locateStepper(SearchSample.Default, SEARCH_FIELD_NAMES.guests)).toBeVisible();
  await expect(states.locateStepper(SearchSample.Rooms, SEARCH_FIELD_NAMES.rooms)).toBeVisible();
  await expect(states.locateCategory(SearchSample.Rooms)).toBeVisible();
  await expect(states.locateStepper(SearchSample.Default, SEARCH_FIELD_NAMES.rooms)).toHaveCount(0);
  await expect(states.locateCategory(SearchSample.Default)).toHaveCount(0);
});

test('F-10 AC-1: the rooms search has the dates, guests, rooms, category and «Знайти»', async ({
  page,
}) => {
  const states = new SearchStatesPage(page);
  await states.open();
  for (const control of states.locateRoomsControls(SearchSample.Rooms)) {
    await expect(control).toBeVisible();
  }
});

test('F-10 AC-1: the rooms search has no destination', async ({ page }) => {
  const states = new SearchStatesPage(page);
  await states.open();
  await expect(states.locateDates(SearchSample.Rooms)).toBeVisible();
  await expect(states.locateDestination(SearchSample.Rooms)).toHaveCount(0);
});

test('F-10 AC-1: the rooms search starts at one room and cannot go lower', async ({ page }) => {
  const states = new SearchStatesPage(page);
  await states.open();
  const rooms = states.locateStepper(SearchSample.Rooms, SEARCH_FIELD_NAMES.rooms);
  await expect(rooms).toContainText(ROOMS_DEFAULT_TEXT);
  await expect(rooms.getByRole('button', { name: STEPPER_LESS })).toBeDisabled();
});

test('F-10 AC-1: the rooms search adds a room with «Більше»', async ({ page }) => {
  const states = new SearchStatesPage(page);
  await states.open();
  const rooms = states.locateStepper(SearchSample.Rooms, SEARCH_FIELD_NAMES.rooms);
  await rooms.getByRole('button', { name: STEPPER_MORE }).click();
  await expect(rooms).toContainText(ROOMS_AFTER_MORE_TEXT);
});

for (const row of VARIANT_ROWS) {
  for (const where of PLACES) {
    test(`F-10 AC-1: at ${where.width} px the ${row.variant} search draws its controls ${where.words}`, async ({
      page,
    }) => {
      await setViewport(page, where.width);
      const states = new SearchStatesPage(page);
      await states.open();
      const controls =
        row.sample === SearchSample.Default
          ? states.locateDefaultControls(row.sample)
          : states.locateRoomsControls(row.sample);
      const expected = controls.slice(1).map(() => true);
      await expect.poll(() => readPlaces(controls, where.place)).toEqual(expected);
    });
  }
}

test('F-10 AC-1: the dates slot can hold an error: the field is invalid and says why', async ({
  page,
}) => {
  const states = new SearchStatesPage(page);
  await states.open();
  await expect(states.locateDates(SearchSample.DatesError)).toHaveAttribute('aria-invalid', 'true');
  await expect(states.locateSearchForm(SearchSample.DatesError).getByRole('alert')).toHaveText(
    CHOICE_ERRORS[ChoiceSection.DateRange]
  );
});

test('F-10 AC-1: the default search shows no dates error', async ({ page }) => {
  const states = new SearchStatesPage(page);
  await states.open();
  await expect(states.locateDates(SearchSample.DatesError)).toBeVisible();
  await expect(states.locateDates(SearchSample.Default)).not.toHaveAttribute(
    'aria-invalid',
    'true'
  );
  await expect(states.locateSearchForm(SearchSample.Default).getByRole('alert')).toHaveCount(0);
});

test('F-10 AC-1: the action slot can hold a busy «Знайти»: disabled and busy', async ({ page }) => {
  const states = new SearchStatesPage(page);
  await states.open();
  const action = states.locateAction(SearchSample.Busy);
  await expect(action).toBeDisabled();
  await expect(action).toHaveAttribute('aria-busy', 'true');
});
