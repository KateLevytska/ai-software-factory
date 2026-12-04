import { expect, type Locator } from '@playwright/test';
import { REQUIREMENT_ITEMS } from './other-fields-texts.ts';

/** The places of the requirements in the list the page shows (REQUIREMENT_ITEMS). */
enum Requirement {
  Uppercase = 0,
  Lowercase = 1,
  Digit = 2,
  Special = 3,
  Length = 4,
}

/** Which requirement of the list (the index in REQUIREMENT_ITEMS) each WEAK_PASSWORDS row leaves unmet, in the rows' order. */
export const UNMET_REQUIREMENTS = [
  [Requirement.Uppercase],
  [Requirement.Lowercase],
  [Requirement.Digit],
  [Requirement.Special],
  [Requirement.Length],
  [Requirement.Length],
];

/** Asserts the list names every requirement and marks as met all of them except those at the given positions. */
export async function expectRequirementsUnmet(
  requirements: Locator,
  unmet: number[]
): Promise<void> {
  const items = requirements.getByRole('listitem');
  await expect(items).toHaveText([...REQUIREMENT_ITEMS]);
  for (const position of REQUIREMENT_ITEMS.keys()) {
    if (unmet.includes(position)) await expect(items.nth(position)).not.toHaveAttribute('data-met');
    else await expect(items.nth(position)).toHaveAttribute('data-met');
  }
}
