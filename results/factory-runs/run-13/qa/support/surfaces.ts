import type { Locator, Page } from '@playwright/test';
import { convertHexToRgb } from './theme.ts';

const TRANSPARENT = 'rgba(0, 0, 0, 0)';

/** A text colour and the colour of the first surface behind it that paints one, both as the browser computes them. */
export interface TextSurface {
  readonly text: string;
  readonly background: string;
}

/** The theme's canvas colour (the white surface of DEF-DS-05) as the browser reports a computed colour: `rgb(r, g, b)`. */
export async function readCanvasColour(page: Page): Promise<string> {
  const token = await page.evaluate(() =>
    getComputedStyle(document.documentElement).getPropertyValue('--color-canvas').trim()
  );
  return convertHexToRgb(token);
}

/** What an element's text reads on: its own colour and the nearest painted background above it. */
export async function readTextSurface(element: Locator): Promise<TextSurface> {
  return element.evaluate((node, transparent) => {
    const text = getComputedStyle(node).color;
    let surface: Element | null = node;
    while (surface && getComputedStyle(surface).backgroundColor === transparent) {
      surface = surface.parentElement;
    }
    const background = surface ? getComputedStyle(surface).backgroundColor : transparent;
    return { text, background };
  }, TRANSPARENT);
}
