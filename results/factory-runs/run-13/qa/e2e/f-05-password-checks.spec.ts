import { expect, test } from '@playwright/test';
import { DesignSystemPage } from './design-system.page.ts';
import {
  REQUIREMENT_ITEMS,
  REQUIREMENT_STATES,
  STRENGTH_LEVELS,
  STRENGTH_SEGMENTS,
} from '../support/other-fields-texts.ts';

for (const [index, row] of REQUIREMENT_STATES.entries()) {
  test(`F-05 AC-3: the requirements list all ${REQUIREMENT_ITEMS.length} rules in the ${row.state} state`, async ({
    page,
  }) => {
    const gallery = new DesignSystemPage(page);
    await gallery.open();
    await expect(gallery.locateRequirements(index).getByRole('listitem')).toHaveText([
      ...REQUIREMENT_ITEMS,
    ]);
  });

  for (const [item, name] of REQUIREMENT_ITEMS.entries()) {
    const isMet = row.met[item] === true;
    test(`F-05 AC-3: «${name}» is ${isMet ? 'marked met' : 'not marked met'} in the ${row.state} state`, async ({
      page,
    }) => {
      const gallery = new DesignSystemPage(page);
      await gallery.open();
      const entry = gallery.locateRequirements(index).getByRole('listitem').nth(item);
      await expect(entry).toHaveText(name);
      if (isMet) await expect(entry).toHaveAttribute('data-met');
      else await expect(entry).not.toHaveAttribute('data-met');
    });
  }
}

for (const [index, level] of STRENGTH_LEVELS.entries()) {
  test(`F-05 AC-3: the ${level.state} strength shows ${level.points} of ${STRENGTH_SEGMENTS} points`, async ({
    page,
  }) => {
    const gallery = new DesignSystemPage(page);
    await gallery.open();
    const meter = gallery.locateStrength(index);
    await expect(meter).toHaveAttribute('aria-valuenow', String(level.points));
    await expect(meter).toHaveAttribute('aria-valuemax', String(STRENGTH_SEGMENTS));
  });

  test(`F-05 AC-3: the ${level.state} strength is named in words «${level.word}»`, async ({
    page,
  }) => {
    const gallery = new DesignSystemPage(page);
    await gallery.open();
    await expect(gallery.locateStrength(index)).toHaveAttribute('aria-valuetext', level.word);
    await expect(gallery.locateStrengthWord(level.word)).toBeVisible();
  });
}
