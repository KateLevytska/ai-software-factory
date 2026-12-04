import { expect, test } from '@playwright/test';
import { ChoicesPage } from './choices.page.ts';
import {
  CHOICE_LABELS,
  ChoiceSection,
  ChoiceState,
  MULTISELECT_OPTIONS,
} from '../support/choice-texts.ts';

const [WIFI, PARKING, POOL] = MULTISELECT_OPTIONS as [string, string, string];

test('F-04 AC-2: the multiselect opens with a click and lists its options, none chosen', async ({
  page,
}) => {
  const choices = new ChoicesPage(page);
  await choices.open();
  const list = await choices.openList(ChoiceSection.Multiselect);
  await expect(list.getByRole('option')).toHaveText(MULTISELECT_OPTIONS);
  await expect(list.getByRole('option', { selected: true })).toHaveCount(0);
});

test('F-04 AC-2: choosing two options keeps both chosen and shows them in the field', async ({
  page,
}) => {
  const choices = new ChoicesPage(page);
  await choices.open();
  const list = await choices.openList(ChoiceSection.Multiselect);
  await list.getByRole('option', { name: WIFI }).click();
  await list.getByRole('option', { name: POOL }).click();
  await expect(list.getByRole('option', { selected: true })).toHaveText([WIFI, POOL]);
  await expect(list.getByRole('option', { name: PARKING })).toHaveAttribute(
    'aria-selected',
    'false'
  );
  await choices.sendKeys(['Escape']);
  await expect(
    choices.locateSection(ChoiceSection.Multiselect).getByText(`${WIFI}, ${POOL}`)
  ).toHaveCount(1);
});

test('F-04 AC-2: Enter opens the multiselect from the keyboard and Escape closes it', async ({
  page,
}) => {
  const choices = new ChoicesPage(page);
  await choices.open();
  const field = choices.locateField(ChoiceSection.Multiselect, ChoiceState.Empty);
  await field.focus();
  await expect(field).toHaveAttribute('aria-expanded', 'false');
  await choices.sendKeys(['Enter']);
  await expect(field).toHaveAttribute('aria-expanded', 'true');
  await choices.sendKeys(['Escape']);
  await expect(field).toHaveAttribute('aria-expanded', 'false');
  await expect(
    choices
      .locateSection(ChoiceSection.Multiselect)
      .getByText(CHOICE_LABELS[ChoiceSection.Multiselect], {
        exact: true,
      })
  ).not.toHaveCount(0);
});

test('F-04 AC-2: the arrow keys and Space choose options of the multiselect', async ({ page }) => {
  const choices = new ChoicesPage(page);
  await choices.open();
  const field = choices.locateField(ChoiceSection.Multiselect, ChoiceState.Empty);
  await field.focus();
  const before = await choices.countLists();
  await choices.sendKeys(['Enter']);
  const list = await choices.waitForOpenedList(before);
  await expect(list.getByRole('option').first()).toBeVisible();
  await choices.sendKeys(['ArrowDown', 'Space']);
  await expect(list.getByRole('option', { selected: true })).toHaveText([PARKING]);
  await choices.sendKeys(['ArrowDown', 'Space']);
  await expect(list.getByRole('option', { selected: true })).toHaveText([PARKING, POOL]);
});
