import { expect, test, type Locator } from '@playwright/test';
import { ShellPage } from './shell.page.ts';
import { readEdges } from '../support/layout.ts';
import { PRODUCT_CONFIG } from '../support/product.ts';
import { SHELL_TEXT, UNKNOWN_ROUTE } from '../support/shell-texts.ts';
import { convertHexToRgb } from '../support/theme.ts';
import { setViewport, Viewport } from '../support/viewports.ts';

const { colors, surfaces, fonts } = PRODUCT_CONFIG.brand;
const corners: string = PRODUCT_CONFIG.brand.corners;
const SQUARE_RADIUS = '0px';

interface ColourRow {
  readonly name: string;
  readonly locate: (shell: ShellPage) => Locator;
  readonly property: string;
  readonly hex: string;
}

const COLOUR_ROWS: readonly ColourRow[] = [
  {
    name: "the page background is the brand's background colour",
    locate: shell => shell.page.locator('body'),
    property: 'background-color',
    hex: colors.background,
  },
  {
    name: "the page's heading is in the brand's text colour",
    locate: shell => shell.heading,
    property: 'color',
    hex: colors.text,
  },
  {
    name: "the page's hint is in the brand's secondary text colour",
    locate: shell => shell.main.getByText(SHELL_TEXT.notFoundHint),
    property: 'color',
    hex: colors['text-secondary'],
  },
  {
    name: "the home link's background is the brand's primary colour",
    locate: shell => shell.homeLinkInPage,
    property: 'background-color',
    hex: colors.primary,
  },
  {
    name: "the home link's text is the brand's inverse text colour",
    locate: shell => shell.homeLinkInPage,
    property: 'color',
    hex: colors['text-inverse'],
  },
  {
    name: "the header lies on the brand's header surface",
    locate: shell => shell.header,
    property: 'background-color',
    hex: surfaces.header.background,
  },
  {
    name: "the footer lies on the brand's footer surface",
    locate: shell => shell.footer,
    property: 'background-color',
    hex: surfaces.footer.background,
  },
  {
    name: "the header's bottom border is the brand's border colour",
    locate: shell => shell.header,
    property: 'border-bottom-color',
    hex: colors.border,
  },
  {
    name: "the footer's top border is the brand's border colour",
    locate: shell => shell.footer,
    property: 'border-top-color',
    hex: colors.border,
  },
];

for (const row of COLOUR_ROWS) {
  test(`F-01 AC-1: ${row.name}`, async ({ page }) => {
    const shell = new ShellPage(page);
    await shell.open(UNKNOWN_ROUTE);
    await expect(row.locate(shell)).toHaveCSS(row.property, convertHexToRgb(row.hex));
  });
}

test("F-01 AC-1: headings are set in the brand's heading font", async ({ page }) => {
  const shell = new ShellPage(page);
  await shell.open(UNKNOWN_ROUTE);
  await expect(shell.heading).toHaveCSS('font-family', new RegExp(`^"?${fonts.heading}"?,`));
});

test("F-01 AC-1: the text is set in the brand's body font", async ({ page }) => {
  const shell = new ShellPage(page);
  await shell.open(UNKNOWN_ROUTE);
  await expect(shell.main.getByText(SHELL_TEXT.notFoundHint)).toHaveCSS(
    'font-family',
    new RegExp(`^"?${fonts.body}"?,`)
  );
});

const expectedRadius =
  corners === 'square' ? SQUARE_RADIUS : PRODUCT_CONFIG.designSystem.radii.control;

test("F-01 AC-1: the menu button's corners follow the brand's corners", async ({ page }) => {
  const shell = new ShellPage(page);
  await setViewport(page, Viewport.Mobile);
  await shell.open(UNKNOWN_ROUTE);
  await expect(shell.openMenuButton).toHaveCSS('border-radius', expectedRadius);
});

test("F-01 AC-1: the home link's corners follow the brand's corners", async ({ page }) => {
  const shell = new ShellPage(page);
  await shell.open(UNKNOWN_ROUTE);
  await expect(shell.homeLinkInPage).toHaveCSS('border-radius', expectedRadius);
});

const CONTROL_HEIGHT_PX = PRODUCT_CONFIG.designSystem.controlHeightPx;

test("F-01 AC-1: the menu button is as wide and as high as the design system's control", async ({
  page,
}) => {
  const shell = new ShellPage(page);
  await setViewport(page, Viewport.Mobile);
  await shell.open(UNKNOWN_ROUTE);
  const edges = await readEdges(shell.openMenuButton);
  expect(edges.bottom - edges.top).toBe(CONTROL_HEIGHT_PX);
  expect(edges.right - edges.left).toBe(CONTROL_HEIGHT_PX);
});

test("F-01 AC-1: the sign-in link is as high as the design system's control", async ({ page }) => {
  const shell = new ShellPage(page);
  await setViewport(page, Viewport.Desktop);
  await shell.open(UNKNOWN_ROUTE);
  const edges = await readEdges(shell.signInLink);
  expect(edges.bottom - edges.top).toBe(CONTROL_HEIGHT_PX);
});

test("F-01 AC-1: the home link of the not-found page is as high as the design system's control", async ({
  page,
}) => {
  const shell = new ShellPage(page);
  await shell.open(UNKNOWN_ROUTE);
  const edges = await readEdges(shell.homeLinkInPage);
  expect(edges.bottom - edges.top).toBe(CONTROL_HEIGHT_PX);
});
