import { expect, test } from '@playwright/test';
import { FramePage } from './frame.page.ts';
import { FRAME_STATES } from '../support/frame-texts.ts';

for (const row of FRAME_STATES) {
  for (const state of row.states) {
    test(`F-06 AC-1: ${row.section} shows its ${state} variant in the gallery`, async ({
      page,
    }) => {
      const frame = new FramePage(page);
      await frame.open();
      await expect(frame.locateStateHeading(row.section, state)).toBeVisible();
    });
  }
}
