// Every surface's colours come from brand.surfaces, generated into styles.css: no agent writes an
// `on-<surface>` utility or a surface's colour by hand (run-12 F-01, the 24.11 one-home audit, item 2).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { measureContrast, shiftForHover } from '../../../../packages/contracts/src/colour.ts';
import {
  groupSurfaces,
  listSurfaceTokens,
  overlaySurfaces,
  readBrandSurfaces,
  renderSurfaceUtilities,
  StackSurface,
  toSurfaceName,
} from './surface-utilities.ts';

/** The page and surfaces of the run-12 hotel brand (workspace/hotel-booking-app/product.variables.yaml). */
const PAGE = {
  text: '#26241f',
  'text-secondary': '#4f4b43',
  link: '#1e2a78',
  danger: '#a61b12',
  border: '#8a857a',
  primary: '#1e2a78',
  'text-inverse': '#ffffff',
  background: '#faf8f3',
  scrim: '#14110d',
};
const SURFACES = {
  canvas: { background: '#ffffff', text: '#26241f', primary: '#1e2a78' },
  'glass-on-photo-dark': { background: '#d4d1ce', text: '#26241f', border: '#6b665b' },
  'glass-on-photo-light': { background: '#f8f4eb', text: '#26241f', border: '#8a857a' },
  scrim: { background: '#14110d', text: '#FFFFFF', danger: '#ff9b9b', border: '#8a857a' },
  footer: { background: '#26241f', text: '#ffffff', 'text-secondary': '#d8d3c8' },
};

const utilityOf = (css: string, name: string): string =>
  new RegExp(`@utility on-${name} \\{\\n([\\s\\S]*?)\\n\\}`).exec(css)?.[1] ?? '';

const tokenOf = (utility: string, token: string): string =>
  new RegExp(`--color-${token}: (#[0-9a-f]{6});`).exec(utility)?.[1] ?? '';

test("the naming rule: on- + the surface's name without the photo's tone", () => {
  assert.equal(toSurfaceName('glass-on-photo-dark'), 'glass');
  assert.equal(toSurfaceName('glass-on-photo-light'), 'glass');
  assert.equal(toSurfaceName('glass-dark'), 'glass');
  assert.equal(toSurfaceName('canvas'), 'canvas');
  assert.equal(toSurfaceName('card-muted'), 'card-muted');
});

test('the variants over a dark and a light photo are one surface: per role, the colour that reads on both', () => {
  const glass = groupSurfaces(SURFACES).get('glass');
  assert.equal(glass?.['border'], '#6b665b', 'the darker border reads on both tones');
  assert.equal(glass?.['text'], '#26241f');
  assert.equal(glass && 'background' in glass, false, 'translucent: no background of its own');
  assert.equal(groupSurfaces(SURFACES).get('scrim')?.['text'], '#ffffff', 'hex in lower case');
});

test("every surface's utility sets its roles, the page's where they read on it, and its focus ring", () => {
  const css = renderSurfaceUtilities(readBrandSurfaces(PAGE, SURFACES));
  const scrim = utilityOf(css, 'scrim');
  assert.match(scrim, /--color-text: #ffffff;/);
  assert.match(scrim, /--color-danger: #ff9b9b;/, 'the error readable on the scrim');
  assert.notEqual(tokenOf(scrim, 'link'), PAGE.link, "the page's dark link is not readable there");
  assert.match(scrim, /--color-focus: #ffffff;/, 'no primary of its own: the ring in its text');
  const canvas = utilityOf(css, 'canvas');
  assert.equal(tokenOf(canvas, 'link'), PAGE.link, "a light card keeps the page's link");
  assert.equal(tokenOf(canvas, 'text-secondary'), PAGE['text-secondary']);
  assert.match(scrim, /color: var\(--color-text\);/);
  assert.match(utilityOf(css, 'canvas'), /--color-focus: #1e2a78;/, 'its primary rings it');
  assert.match(utilityOf(css, 'glass'), /--color-border: #6b665b;/);
  for (const surface of Object.values(StackSurface))
    assert.ok(utilityOf(css, surface), `on-${surface}: every surface of the stack has its utility`);
  assert.equal(
    utilityOf(css, 'header'),
    utilityOf(css, 'page'),
    "a surface the brand does not name lies on the page and reads the page's colours"
  );
});

test("PrimeNG's per-surface variables follow the surface's action colour", () => {
  const scrim = utilityOf(renderSurfaceUtilities(readBrandSurfaces(PAGE, SURFACES)), 'scrim');
  assert.match(scrim, /--p-focus-ring-color: var\(--color-focus\);/);
  assert.match(scrim, /--p-button-danger-focus-ring-color: var\(--color-focus\);/);
  assert.match(scrim, /--p-button-outlined-primary-border-color: #ffffff;/);
  assert.match(scrim, /--p-button-outlined-primary-color: #ffffff;/);
  assert.match(
    scrim,
    /--p-button-outlined-primary-hover-background: color-mix\(in oklab, #ffffff 8%, transparent\);/
  );
  assert.match(
    scrim,
    /--p-button-outlined-primary-active-background: color-mix\(in oklab, #ffffff 16%, transparent\);/
  );
});

test("the surfaces' tokens: each background, the page's for one the brand does not name", () => {
  const tokens = listSurfaceTokens(readBrandSurfaces(PAGE, SURFACES));
  assert.ok(tokens.includes('  --color-focus: #1e2a78;'), "the page's focus ring: its primary");
  assert.ok(tokens.includes('  --color-canvas: #ffffff;'));
  assert.ok(tokens.includes('  --color-footer: #26241f;'));
  assert.ok(tokens.includes('  --color-header: var(--color-background);'));
  assert.equal(
    tokens.some(token => token.includes('--color-dialog')),
    false,
    'a dialog lies on canvas: no surface of its own'
  );
  assert.equal(
    tokens.some(token => /--color-(scrim|glass|page):/.test(token)),
    false,
    'the palette has scrim, glass is translucent, the page is the background'
  );
});

test("a surface of the brand's own gets its utility too; invalid names and colours are left out", () => {
  const css = renderSurfaceUtilities(
    readBrandSurfaces(PAGE, {
      'card-muted': { background: '#eeeeee', text: '#111111' },
      'Bad Name': { text: '#000000' },
      sidebar: { text: 'red' },
    })
  );
  assert.match(utilityOf(css, 'card-muted'), /--color-text: #111111;/);
  assert.doesNotMatch(css, /Bad Name|red/);
  assert.match(
    utilityOf(css, 'sidebar'),
    /--color-text: #26241f;/,
    "an invalid colour: the page's"
  );
});

test('a dark surface that names only its text: every other role reads on it, none is the page’s', () => {
  const page = { ...PAGE, 'text-secondary': '#575757', link: '#0e53e9', border: '#dadada' };
  const css = renderSurfaceUtilities(
    readBrandSurfaces(page, { footer: { background: '#1e252c', text: '#ffffff' } })
  );
  const footer = utilityOf(css, 'footer');
  const floors: Record<string, number> = {
    'text-secondary': 4.5,
    link: 4.5,
    danger: 4.5,
    border: 3,
    primary: 3,
    focus: 3,
  };
  for (const [role, floor] of Object.entries(floors)) {
    const colour = tokenOf(footer, role);
    assert.ok(colour, `on-footer sets ${role}`);
    assert.ok(measureContrast(colour, '#1e252c') >= floor, `${role} ${colour} reads on the footer`);
  }
  assert.notEqual(tokenOf(footer, 'text-secondary'), '#575757', 'not the page’s grey (2.14:1)');
  assert.notEqual(tokenOf(footer, 'link'), '#0e53e9', 'not the page’s blue (1.13:1)');
  const label = tokenOf(footer, 'text-inverse');
  assert.ok(measureContrast(label, tokenOf(footer, 'primary')) >= 4.5, 'the label on its action');
});

test("the designer's outlined action and focus ring of a surface win over its primary", () => {
  const css = renderSurfaceUtilities(
    readBrandSurfaces(PAGE, {
      canvas: {
        background: '#ffffff',
        text: '#26241f',
        primary: '#1e2a78',
        'outlined-action': '#7a2e12',
        focus: '#0b6e4f',
      },
    })
  );
  const canvas = utilityOf(css, 'canvas');
  assert.match(canvas, /--color-focus: #0b6e4f;/);
  assert.match(canvas, /--p-button-outlined-primary-color: #7a2e12;/);
  assert.match(canvas, /--p-button-outlined-primary-border-color: #7a2e12;/);
});

test("a surface's filled action and its hover follow the surface's own primary", () => {
  const hover = (colour: string): string => shiftForHover(colour, 0.08, 0.3);
  const css = renderSurfaceUtilities(
    readBrandSurfaces(
      { ...PAGE, 'primary-hover': '#111a55' },
      { footer: { background: '#26241f', text: '#ffffff', primary: '#f2c14e' } },
      { hover }
    )
  );
  const footer = utilityOf(css, 'footer');
  assert.match(footer, /--color-primary: #f2c14e;/);
  assert.match(footer, new RegExp(`--color-primary-hover: ${hover('#f2c14e')};`));
  assert.match(footer, /--p-button-primary-background: var\(--color-primary\);/);
  assert.match(footer, /--p-button-primary-hover-background: var\(--color-primary-hover\);/);
  assert.match(footer, /--p-button-primary-border-color: var\(--color-primary\);/);
  assert.match(footer, /--p-button-primary-hover-border-color: var\(--color-primary-hover\);/);
  assert.match(footer, /--p-button-primary-color: var\(--color-text-inverse\);/);
  assert.match(
    utilityOf(css, 'canvas'),
    /--color-primary-hover: #111a55;/,
    "the page's own hover for the page's colour"
  );
});

test("a brand's surface replaces the default of the same utility whole", () => {
  const surfaces = overlaySurfaces<Readonly<Record<string, string>>>(
    { canvas: { background: '#ffffff' }, scrim: { text: '#ffffff', danger: '#ff9b9b' } },
    { 'scrim-on-photo-dark': { background: '#14110d', text: '#f0ede6' } }
  );
  assert.deepEqual(Object.keys(surfaces).sort(), ['canvas', 'scrim-on-photo-dark']);
  const scrim = groupSurfaces(surfaces, PAGE).get('scrim');
  assert.equal(scrim?.['text'], '#f0ede6', "the designer's colour, not the default's");
});

test("a dark page: a role the brand does not name keeps the Factory's colour only where it reads there", () => {
  const defaults = {
    text: '#232323',
    'text-secondary': '#575757',
    link: '#0e53e9',
    danger: '#b70b0b',
    border: '#dadada',
    primary: '#00ad0c',
    'text-inverse': '#ffffff',
    background: '#f7f7f7',
    scrim: '#0b0f14',
  };
  const dark = { background: '#121212', text: '#f2f2f2' };
  const { page, pageSurface } = readBrandSurfaces(dark, {}, { defaults });
  assert.equal(page['text'], '#f2f2f2', 'what the brand names stays');
  assert.equal(page['background'], '#121212');
  assert.equal(page['scrim'], '#0b0f14', "a tone that is no role stays the Factory's");
  for (const role of ['text-secondary', 'link', 'danger'])
    assert.ok(
      measureContrast(page[role]!, dark.background) >= 4.5,
      `${role} ${page[role]} reads on the dark page`
    );
  assert.notEqual(page['link'], defaults.link, "never the skeleton's blue");
  assert.equal(pageSurface['link'], page['link'], 'the page utility and the tokens agree');
  const light = readBrandSurfaces({ background: '#ffffff' }, {}, { defaults }).page;
  assert.equal(light['link'], defaults.link, "on a light page the Factory's colours read and stay");
  assert.equal(light['text-secondary'], defaults['text-secondary']);
});
