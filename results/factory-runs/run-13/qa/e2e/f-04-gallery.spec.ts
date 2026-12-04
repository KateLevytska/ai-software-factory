import { expect, test } from '@playwright/test';
import { ChoicesPage } from './choices.page.ts';
import {
  CHOICE_ERRORS,
  CHOICE_LABELS,
  CHOICE_STATES,
  ChoiceSection,
  ChoiceState,
  DATE_PLACEHOLDER,
  DATE_SAMPLE_END,
  DATE_SAMPLE_START,
  MULTISELECT_FILLED_VALUE,
  MULTISELECT_VALUE_STATES,
  SEARCH_NOTHING_FOUND,
  SELECT_FILLED_VALUE,
  SelectVariant,
} from '../support/choice-texts.ts';

const CHOICE_SECTIONS = Object.values(ChoiceSection);
const SELECT_VARIANTS = Object.values(SelectVariant);
const CLOSED_STATES = [
  ChoiceState.Empty,
  ChoiceState.Filled,
  ChoiceState.Focus,
  ChoiceState.Error,
  ChoiceState.Disabled,
];

for (const section of CHOICE_SECTIONS) {
  test(`F-04 AC-1: /design-system shows the ${section} section`, async ({ page }) => {
    const choices = new ChoicesPage(page);
    await choices.open();
    await expect(
      choices.locateSection(section).getByRole('heading', { level: 2, name: section })
    ).toBeVisible();
  });

  for (const state of CHOICE_STATES) {
    test(`F-04 AC-1: ${section} is drawn in its ${state} state`, async ({ page }) => {
      const choices = new ChoicesPage(page);
      await choices.open();
      await expect(choices.locateStateHeading(section, state)).toHaveCount(1);
      await expect(choices.locateField(section, state)).toBeAttached();
    });
  }

  test(`F-04 AC-1: ${section} in its error state shows its error under the field and names it`, async ({
    page,
  }) => {
    const choices = new ChoicesPage(page);
    await choices.open();
    await expect(choices.locateErrors(section)).toHaveText([CHOICE_ERRORS[section]]);
    const field = choices.locateField(section, ChoiceState.Error);
    await expect(field).toHaveAttribute('aria-invalid', 'true');
    await expect(field).toHaveAccessibleDescription(CHOICE_ERRORS[section]);
  });

  test(`F-04 AC-1: ${section} in its disabled state cannot be used`, async ({ page }) => {
    const choices = new ChoicesPage(page);
    await choices.open();
    await expect(choices.locateField(section, ChoiceState.Disabled)).toBeDisabled();
    for (const state of CLOSED_STATES.filter(other => other !== ChoiceState.Disabled)) {
      await expect(choices.locateField(section, state)).toBeEnabled();
    }
  });

  test(`F-04 AC-1: every ${section} field is named by its label`, async ({ page }) => {
    const choices = new ChoicesPage(page);
    await choices.open();
    const role = section === ChoiceSection.DateRange ? 'textbox' : 'combobox';
    await expect(
      choices.locateSection(section).getByRole(role, { name: CHOICE_LABELS[section], exact: true })
    ).toHaveCount(CHOICE_STATES.length);
  });
}

for (const variant of SELECT_VARIANTS) {
  test(`F-04 AC-1: the select shows its ${variant} variant open with a search field`, async ({
    page,
  }) => {
    const choices = new ChoicesPage(page);
    await choices.open();
    await expect(choices.locateStateHeading(ChoiceSection.Select, variant)).toHaveCount(1);
    await expect(choices.locateSearchBox(variant)).toBeVisible();
    await expect(choices.locateSearchList(variant).getByRole('option').first()).toBeVisible();
  });
}

test('F-04 AC-1: the search-empty variant shows the line for no match and no option to choose', async ({
  page,
}) => {
  const choices = new ChoicesPage(page);
  await choices.open();
  const list = choices.locateSearchList(SelectVariant.SearchEmpty);
  await expect(list.getByRole('option')).toHaveText([SEARCH_NOTHING_FOUND]);
  await expect(list.getByRole('option', { disabled: true })).toHaveCount(1);
});

test('F-04 AC-1: the filled select shows its chosen value', async ({ page }) => {
  const choices = new ChoicesPage(page);
  await choices.open();
  await expect(choices.locateField(ChoiceSection.Select, ChoiceState.Filled)).toHaveText(
    SELECT_FILLED_VALUE
  );
  await expect(choices.locateField(ChoiceSection.Select, ChoiceState.Empty)).not.toHaveText(
    SELECT_FILLED_VALUE
  );
});

test('F-04 AC-1: the filled multiselect shows its chosen values', async ({ page }) => {
  const choices = new ChoicesPage(page);
  await choices.open();
  await expect(
    choices.locateSection(ChoiceSection.Multiselect).getByText(MULTISELECT_FILLED_VALUE)
  ).toHaveCount(MULTISELECT_VALUE_STATES.length);
});

test('F-04 AC-1: the filled date range shows its stay and the empty one its placeholder', async ({
  page,
}) => {
  const choices = new ChoicesPage(page);
  await choices.open();
  const stay = new RegExp(`^${DATE_SAMPLE_START} \\S+ – ${DATE_SAMPLE_END} \\S+$`);
  await expect(choices.locateField(ChoiceSection.DateRange, ChoiceState.Filled)).toHaveValue(stay);
  const empty = choices.locateField(ChoiceSection.DateRange, ChoiceState.Empty);
  await expect(empty).toHaveValue('');
  await expect(empty).toHaveAttribute('placeholder', DATE_PLACEHOLDER);
});
