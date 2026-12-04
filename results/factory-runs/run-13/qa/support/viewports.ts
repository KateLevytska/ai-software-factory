import type { Page } from '@playwright/test';

/** The widths AC-5 of F-01 names; heights are not part of any criterion. */
export enum Viewport {
  Mobile = 375,
  Desktop = 1280,
}

const VIEWPORT_HEIGHT_PX = 800;
/** Low enough for the shell and its page not to fit, so the page scrolls. */
export const SHORT_VIEWPORT_HEIGHT_PX = 200;

export async function setViewport(
  page: Page,
  width: number,
  height = VIEWPORT_HEIGHT_PX
): Promise<void> {
  await page.setViewportSize({ width, height });
}

/** Both widths a layout clause names. */
export const ALL_VIEWPORTS = [Viewport.Mobile, Viewport.Desktop];
