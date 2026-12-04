import { expect, type Locator, type Page } from '@playwright/test';

export interface LayoutWidths {
  readonly scrollWidth: number;
  readonly innerWidth: number;
}

export interface Edges {
  readonly top: number;
  readonly bottom: number;
  readonly left: number;
  readonly right: number;
}

export interface OwnWidth {
  readonly scrollWidth: number;
  readonly clientWidth: number;
}

/** The page's scrollable width and the window's width: scrollWidth above innerWidth is a sideways scroll. */
export async function readLayoutWidths(page: Page): Promise<LayoutWidths> {
  return page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
}

/** The four edges of an element in the window; throws when the element is not displayed. */
export async function readEdges(locator: Locator): Promise<Edges> {
  const box = await locator.boundingBox();
  if (!box) throw new Error('The element has no box: it is not displayed');
  return { top: box.y, bottom: box.y + box.height, left: box.x, right: box.x + box.width };
}

/** An element's own content width against its own box: scrollWidth above clientWidth is a sideways overflow inside it. */
export async function readOwnWidth(locator: Locator): Promise<OwnWidth> {
  return locator.evaluate(element => ({
    scrollWidth: element.scrollWidth,
    clientWidth: element.clientWidth,
  }));
}

/** Scrolls the page to its end and returns how far it is scrolled. */
export async function scrollToEnd(page: Page): Promise<number> {
  return page.evaluate(() => {
    window.scrollTo(0, document.documentElement.scrollHeight);
    return window.scrollY;
  });
}

export interface Size {
  readonly width: number;
  readonly height: number;
}

/** The rendered width and height of every element the locator matches, in the order of the page. */
export async function readSizes(locator: Locator): Promise<Size[]> {
  return locator.evaluateAll(elements =>
    elements.map(element => {
      const box = element.getBoundingClientRect();
      return { width: box.width, height: box.height };
    })
  );
}

/** Whether two elements' boxes share some area (one lies over the other, wholly or in part). */
export function isOverlapping(first: Edges, second: Edges): boolean {
  return (
    first.left < second.right &&
    second.left < first.right &&
    first.top < second.bottom &&
    second.top < first.bottom
  );
}

/** How far the bottom of an element lies above the bottom of the element that holds it (the card an action sits in). */
export async function readGapBelow(inner: Locator, holder: Locator): Promise<number> {
  const [innerEdges, holderEdges] = [await readEdges(inner), await readEdges(holder)];
  return holderEdges.bottom - innerEdges.bottom;
}

/** The computed `filter` of an element and of each of its ancestors, the element first: what could blur it. */
export async function readFilterChain(locator: Locator): Promise<string[]> {
  return locator.evaluate(element => {
    const filters: string[] = [];
    for (let node: Element | null = element; node; node = node.parentElement) {
      filters.push(getComputedStyle(node).filter);
    }
    return filters;
  });
}

/** The natural width of an image once the browser has loaded its file; 0 while it loads or when the file failed. */
export async function readLoadedWidth(locator: Locator): Promise<number> {
  return locator.evaluate(element => {
    const image = element as HTMLImageElement;
    return image.complete ? image.naturalWidth : 0;
  });
}

/** Whether the second element stands beside the first one on the same row: to its right, their heights overlapping. */
export function isBeside(first: Edges, second: Edges): boolean {
  return second.left >= first.right - 1 && second.top < first.bottom && first.top < second.bottom;
}

/** Whether the second element is stacked under the first one: it starts where the first ends or lower. */
export function isUnder(first: Edges, second: Edges): boolean {
  return second.top >= first.bottom - 1;
}

/** Whether the element is the one a pointer at its centre reaches (or holds it): nothing lies over it. */
export async function isTopmost(locator: Locator): Promise<boolean> {
  return locator.evaluate(element => {
    element.scrollIntoView({ block: 'center' });
    const box = element.getBoundingClientRect();
    const hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
    return hit !== null && element.contains(hit);
  });
}

/** The page is `width` px wide and does not scroll sideways: its scrollable width fits the window. */
export async function expectFitsWindowWidth(page: Page, width: number): Promise<void> {
  const widths = await readLayoutWidths(page);
  expect(widths.innerWidth).toBe(width);
  expect(widths.scrollWidth).toBeLessThanOrEqual(widths.innerWidth);
}
