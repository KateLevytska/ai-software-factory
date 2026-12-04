// One home per value: global best practices, domain defaults, the product's own choices; the code
// reads them only from generated files (owner's decision, 23.11: no hard-coded values).
import { test } from 'node:test';
import { BrandCorners, BrandFieldLabels } from '../../../../packages/contracts/src/index.ts';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { placeValuesBlock, renderValuesBlock } from './defaults-doc.ts';
import { measureContrast, toOklch } from '../../../../packages/contracts/src/colour.ts';
import { generateProductFiles, writeDefaultsSkill } from './generate.ts';
import { ProductVariablesSync } from './product-variables-sync.ts';
import { readFontList } from './brand-fonts.ts';
import {
  GeneratedFile,
  mergeValues,
  placeThemeBlock,
  renderThemeBlock,
  resolveConfig,
  renderOutputs,
  renderRuleIds,
  type ProductVariables,
} from './product-variables.ts';

const FACTORY_ROOT = resolve(import.meta.dirname, '../../../..');
const FONT_LIST = readFontList(FACTORY_ROOT)!;

/** product-values.json as the prototype's runtime reads it. */
interface MockupValuesFile {
  readonly note: string;
  readonly values: Readonly<Record<string, string>>;
  readonly locale?: string;
}

const readMockupValues = (root: string): MockupValuesFile =>
  JSON.parse(readFileSync(join(root, GeneratedFile.MockupValues), 'utf8')) as MockupValuesFile;

const variables = (product: ProductVariables['product']): ProductVariables => ({
  global: {
    version: 1,
    designSystem: {
      controlHeightPx: 44,
      radii: { control: '0.5rem', card: '1rem', badge: '9999px' },
    },
    photos: { targetBytes: 204800 },
    ui: { menu: { fullScreenMaxPx: 768, drawerMaxPx: 991, drawerWidthPercent: 50 } },
  },
  domain: { version: 1, pages: { hotels: 10, desk: 12 } },
  product,
  fonts: FONT_LIST,
});

test('the product overrides only domain values; global values stay', () => {
  const config = resolveConfig(
    variables({
      version: 1,
      identity: { currency: 'UAH' },
      overrides: { domain: { pages: { desk: 20 } } },
      photos: { targetBytes: 1 },
      domain: { pages: { hotels: 99 } },
    })
  );
  assert.deepEqual(config['domain'], { pages: { hotels: 10, desk: 20 } }, 'only overrides.domain');
  assert.deepEqual(config['photos'], { targetBytes: 204800 }, 'a global value is never overridden');
  assert.deepEqual(config['identity'], { currency: 'UAH' });
  assert.equal('overrides' in config, false);
  assert.equal('version' in config, false);
});

test('merging keeps the keys an override does not name', () => {
  assert.deepEqual(mergeValues({ a: { b: 1, c: 2 }, d: [1] }, { a: { c: 3 }, d: [2] }), {
    a: { b: 1, c: 3 },
    d: [2],
  });
});

test("the hover of the brand's main colour follows it, unless the brand names its own", () => {
  const withHover = (colors: Record<string, string>): ProductVariables => ({
    global: { designSystem: { hover: { lightnessStep: 0.08, darkestLightness: 0.3 } } },
    domain: {},
    product: { brand: { colors } },
  });
  const derived = /--color-primary-hover: (#[0-9a-f]{6});/.exec(
    renderThemeBlock(withHover({ primary: '#5b3df5' }))
  )?.[1];
  assert.ok(
    derived && derived !== '#5b3df5',
    'a darker shade of the brand, not the skeleton green'
  );
  assert.ok(toOklch(derived).lightness < toOklch('#5b3df5').lightness);
  const own = renderThemeBlock(withHover({ primary: '#5b3df5', 'primary-hover': '#3b1fd0' }));
  const hovers = [...own.matchAll(/--color-primary-hover: (#[0-9a-f]{6});/g)].map(([, hex]) => hex);
  assert.ok(hovers.length, 'the theme and the surfaces of the page’s colour set it');
  assert.ok(
    hovers.every(hex => hex === '#3b1fd0'),
    'the brand’s own hover is kept, never derived over it'
  );
});

test('the theme block: brand colours and fonts, radii by corners, control height and blur', () => {
  const block = renderThemeBlock(
    variables({
      brand: {
        corners: 'square',
        backdropBlurPx: 1,
        colors: { primary: '#5b3df5', canvas: '#ffffff', 'Bad Name': '#000', scrim: 'red' },
        fonts: { heading: 'Playfair Display', body: 'Inter' },
      },
    })
  );
  assert.match(block, /--color-primary: #5b3df5;/);
  assert.match(block, /--color-canvas: #ffffff;/);
  assert.doesNotMatch(block, /Bad Name|--color-scrim/, 'only token names and hex colours');
  assert.match(
    block,
    /--font-heading: 'Playfair Display', ui-serif, Georgia, serif;/,
    "the family's stack from the Factory's list"
  );
  assert.match(block, /--font-sans: 'Inter', ui-sans-serif, system-ui, sans-serif;/);
  assert.match(block, /--radius-control: 0;/);
  assert.match(block, /--radius-badge: 0;/);
  assert.match(block, /--spacing-control: 2.75rem;/);
  assert.match(block, /--blur-backdrop: 1px;/);
  assert.match(
    block,
    /--breakpoint-drawer: 769px;/,
    'the side panel starts past the full-screen menu'
  );
  assert.match(block, /--breakpoint-nav: 992px;/, 'the header shows its items past the side panel');
  assert.match(block, /--container-drawer: 50vw;/);
  assert.match(
    renderThemeBlock(variables({ brand: { corners: 'rounded' } })),
    /--radius-card: 1rem;/
  );
});

test("the theme block holds every surface's utility, generated from brand.surfaces", () => {
  const block = renderThemeBlock(
    variables({
      brand: {
        colors: { text: '#26241f', primary: '#1e2a78', background: '#faf8f3' },
        surfaces: { canvas: { background: '#ffffff' }, scrim: { text: '#ffffff' } },
      },
    })
  );
  assert.match(block, /--color-canvas: #ffffff;/);
  assert.match(block, /@utility on-canvas \{\n {2}--color-text: #26241f;/);
  assert.match(block, /@utility on-scrim \{\n {2}--color-text: #ffffff;/);
  assert.match(block, /\}\n\/\* <\/product-variables> \*\/\n$/, 'inside the generated block');
});

test("the Factory's look until the brand gate: the skeleton's colours, canvas and scrim are defaults", () => {
  const root = mkdtempSync(join(tmpdir(), 'product-variables-defaults-'));
  try {
    mkdirSync(join(root, 'frontend/src'), { recursive: true });
    writeFileSync(join(root, GeneratedFile.Theme), "@import 'tailwindcss';\n");
    writeFileSync(join(root, 'product.variables.yaml'), 'version: 1\n');
    generateProductFiles({
      factoryRoot: FACTORY_ROOT,
      repoRoot: root,
      domain: 'booking',
      check: false,
    });
    const theme = readFileSync(join(root, GeneratedFile.Theme), 'utf8');
    assert.match(theme, /--color-text: #232323;/);
    assert.match(theme, /--color-canvas: #ffffff;/);
    assert.match(theme, /--color-header: #ffffff;/, "the skeleton's white header");
    assert.match(theme, /--color-footer: #ffffff;/);
    assert.match(theme, /--font-sans: 'Montserrat', ui-sans-serif/, 'the fonts are defaults too');
    assert.doesNotMatch(theme, /on-dialog|--color-dialog/, 'a dialog lies on canvas');
    const scrim = /@utility on-scrim \{([^}]*)\}/.exec(theme)?.[1] ?? '';
    assert.match(scrim, /--color-danger: #ff9b9b;/);
    for (const [role, floor] of [
      ['text-secondary', 4.5],
      ['link', 4.5],
      ['border', 3],
    ] as const) {
      const colour = new RegExp(`--color-${role}: (#[0-9a-f]{6});`).exec(scrim)?.[1] ?? '';
      assert.ok(measureContrast(colour, '#0b0f14') >= floor, `on-scrim ${role} reads on the scrim`);
    }
    const config = readFileSync(join(root, GeneratedFile.FrontendConfig), 'utf8');
    assert.match(config, /logoSize: \{\s+width: \d+,\s+height: \d+,?\s+\}/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('the block replaces the previous one at the end of styles.css', () => {
  const first = placeThemeBlock("@import 'tailwindcss';\n", renderThemeBlock(variables({})));
  const again = placeThemeBlock(
    first,
    renderThemeBlock(variables({ brand: { backdropBlurPx: 2 } }))
  );
  assert.equal(again.match(/<product-variables>/g)?.length, 1);
  assert.match(again, /^@import 'tailwindcss';\n\n\/\* <product-variables>/);
  assert.match(again, /--blur-backdrop: 2px;/);
});

test('generate writes the configs and the theme block, then finds no drift; a hand edit is drift', () => {
  const root = mkdtempSync(join(tmpdir(), 'product-variables-'));
  try {
    mkdirSync(join(root, 'frontend/src'), { recursive: true });
    writeFileSync(join(root, GeneratedFile.Theme), "@import 'tailwindcss';\n");
    writeFileSync(
      join(root, 'product.variables.yaml'),
      'version: 1\nidentity:\n  name: Hata.to\n  currency: UAH\nbrand:\n  corners: rounded\n'
    );
    const options = { factoryRoot: FACTORY_ROOT, repoRoot: root, domain: 'booking' };
    assert.deepEqual(
      generateProductFiles({ ...options, check: false }).sort(),
      [
        GeneratedFile.BackendConfig,
        GeneratedFile.FrontendConfig,
        GeneratedFile.MockupValues,
        GeneratedFile.Theme,
        GeneratedFile.QaConfig,
        GeneratedFile.FrontendRules,
        GeneratedFile.BackendRules,
        GeneratedFile.QaRules,
      ].sort()
    );
    const config = readFileSync(join(root, GeneratedFile.FrontendConfig), 'utf8');
    assert.match(config, /name: 'Hata\.to'/);
    assert.match(config, /maxUploadBytes: 2097152/);
    assert.match(config, /maxNights: 30/);
    const marks = readMockupValues(root);
    assert.deepEqual(marks.values, { productName: 'Hata.to' }, 'the mockups read the name too');
    assert.equal(marks.locale, undefined, 'no locale, no language of its own');
    assert.match(marks.note, /never edit by hand/);
    assert.deepEqual(generateProductFiles({ ...options, check: true }), []);
    writeFileSync(join(root, GeneratedFile.QaConfig), 'export const PRODUCT_CONFIG = {};\n');
    assert.deepEqual(generateProductFiles({ ...options, check: true }), [GeneratedFile.QaConfig]);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('the approved brand is recorded in the variables, and every layer follows in main', async () => {
  const root = mkdtempSync(join(tmpdir(), 'product-variables-sync-'));
  try {
    mkdirSync(join(root, 'frontend/src'), { recursive: true });
    writeFileSync(join(root, GeneratedFile.Theme), "@import 'tailwindcss';\n");
    writeFileSync(
      join(root, 'product.variables.yaml'),
      'version: 1\nidentity:\n  locale: uk-UA\n  currency: UAH\nbrand:\n  corners: rounded\n'
    );
    const commits: string[][] = [];
    const sync = new ProductVariablesSync({
      factoryRoot: FACTORY_ROOT,
      repoRoot: root,
      domain: 'booking',
      worktrees: { commitMain: async paths => (commits.push([...paths]), 'abc123') },
    });
    const outcome = await sync.recordBrand({
      name: 'Hata.to',
      palette: { primary: '#5b3df5' },
      fonts: { heading: "'Lora', serif", body: 'Comic Sans MS' },
      themeColours: { 'text-secondary': '#575757', primary: '#000000' },
      look: {
        corners: BrandCorners.Square,
        backdropBlurPx: 1,
        fieldLabels: BrandFieldLabels.Hidden,
      },
    });
    const recorded = readFileSync(join(root, 'product.variables.yaml'), 'utf8');
    assert.match(recorded, /^# The product's own variables/);
    assert.match(recorded, /name: Hata\.to/);
    assert.match(recorded, /locale: uk-UA/, 'what the brand does not name stays');
    assert.match(recorded, /primary: '#5b3df5'/);
    assert.match(recorded, /heading: Lora\n/, 'a font by the family the list names');
    assert.match(
      recorded,
      /body: Montserrat\n/,
      "a font outside the list: the Factory's default the theme loads, never written as it is"
    );
    assert.deepEqual(commits[0], ['product.variables.yaml']);
    assert.ok(outcome && 'files' in outcome && outcome.files.includes(GeneratedFile.Theme));
    const theme = readFileSync(join(root, GeneratedFile.Theme), 'utf8');
    assert.match(theme, /--color-primary: #5b3df5;/, 'the palette wins over a surface token');
    assert.match(theme, /--color-text-secondary: #575757;/, 'the page surface sets the tokens');
    assert.match(recorded, /corners: square/, 'the look she chose on the card');
    assert.match(theme, /--radius-control: 0;/, 'square corners reach the theme');
    assert.match(theme, /--blur-backdrop: 1px;/);
    assert.match(theme, /--font-sans: 'Montserrat'/, 'the theme loads the font the variables name');
    assert.match(
      readFileSync(join(root, GeneratedFile.FrontendConfig), 'utf8'),
      /fonts: \{\n\s+heading: 'Lora',\n\s+body: 'Montserrat',/,
      'PRODUCT_CONFIG names the same fonts'
    );
    assert.equal(await sync.refresh(), null, 'nothing to commit once in step');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("the whole approved brand is recorded, a chosen file in place of the brand's own", async () => {
  const root = mkdtempSync(join(tmpdir(), 'product-variables-brand-'));
  try {
    mkdirSync(join(root, 'frontend/public/brand/variants/logo'), { recursive: true });
    mkdirSync(join(root, 'frontend/public/brand/variants/icon-feature-balcony'), {
      recursive: true,
    });
    writeFileSync(join(root, 'frontend/public/brand/logo.svg'), '<svg>old green</svg>');
    writeFileSync(
      join(root, 'frontend/public/brand/variants/logo/v3.svg'),
      '<svg viewBox="0 0 150 40">pink trophy</svg>'
    );
    writeFileSync(
      join(root, 'frontend/public/brand/variants/icon-feature-balcony/v2.svg'),
      '<svg>rail</svg>'
    );
    writeFileSync(
      join(root, 'product.variables.yaml'),
      'version: 1\nidentity:\n  name: Hotel Booking\n  locale: uk-UA\n'
    );
    const commits: string[][] = [];
    const sync = new ProductVariablesSync({
      factoryRoot: FACTORY_ROOT,
      repoRoot: root,
      domain: 'booking',
      worktrees: { commitMain: async paths => (commits.push([...paths]), 'abc123') },
    });
    await sync.recordBrand({
      name: 'Pink Winners',
      palette: { primary: '#a8164f' },
      fonts: { heading: 'Montserrat', body: 'Inter' },
      logo: 'frontend/public/brand/variants/logo/v3.svg',
      favicon: 'frontend/public/brand/favicon.png',
      scheme: 'triadic',
      icons: [
        {
          use: 'feature balcony',
          file: 'frontend/public/brand/variants/icon-feature-balcony/v2.svg',
        },
        { use: 'search', primeIcon: 'search' },
      ],
      photos: [
        {
          use: 'hero-background',
          file: 'frontend/public/brand/hero-background.webp',
          focus: 'center',
          contentSide: 'left',
        },
      ],
      surfaces: { 'glass-on-photo-dark': { background: '#cfcbc7', text: '#292929' } },
    });
    const recorded = readFileSync(join(root, 'product.variables.yaml'), 'utf8');
    assert.match(recorded, /name: Pink Winners/, 'one name: the approved one');
    assert.doesNotMatch(recorded, /Hotel Booking/);
    assert.match(recorded, /scheme: triadic/);
    assert.match(
      recorded,
      /logo: frontend\/public\/brand\/logo\.svg/,
      "the logo is the brand's own file"
    );
    assert.match(recorded, /favicon: frontend\/public\/brand\/favicon\.png/, 'another type stays');
    assert.match(
      recorded,
      /feature-balcony:\n\s+file: frontend\/public\/brand\/icons\/feature-balcony\.svg/
    );
    assert.match(recorded, /search:\n\s+primeIcon: search/);
    assert.match(recorded, /glass-on-photo-dark:\n\s+background: '#cfcbc7'\n\s+text: '#292929'/);
    assert.match(
      recorded,
      /hero-background:\n\s+file: frontend\/public\/brand\/hero-background\.webp/
    );
    const logo = readFileSync(join(root, 'frontend/public/brand/logo.svg'), 'utf8');
    assert.equal(
      logo,
      '<svg viewBox="0 0 150 40">pink trophy</svg>',
      'run-10: the chosen logo, not the old one'
    );
    assert.match(
      recorded,
      /logoSize:\n\s+width: 150\n\s+height: 40/,
      "run-12: the logo's size is read from the file it chose, never typed"
    );
    assert.equal(
      readFileSync(join(root, 'frontend/public/brand/icons/feature-balcony.svg'), 'utf8'),
      '<svg>rail</svg>'
    );
    assert.deepEqual(commits[0], [
      'product.variables.yaml',
      'frontend/public/brand/logo.svg',
      'frontend/public/brand/icons/feature-balcony.svg',
    ]);
    const config = readFileSync(join(root, GeneratedFile.FrontendConfig), 'utf8');
    assert.match(config, /logo: 'frontend\/public\/brand\/logo\.svg'/, 'every layer reads it');
    assert.match(config, /logoSize: \{\s+width: 150,\s+height: 40,?\s+\}/);
    const marks = readMockupValues(root);
    assert.equal(marks.values['productName'], 'Pink Winners', 'a rename reaches the prototype');
    await sync.recordBrand({
      name: 'Pink Winners',
      palette: { primary: '#a8164f' },
      fonts: { heading: 'Montserrat', body: 'Inter' },
      icons: [{ use: 'search', primeIcon: 'search' }],
    });
    const again = readFileSync(join(root, 'product.variables.yaml'), 'utf8');
    assert.doesNotMatch(again, /feature-balcony/, 'an icon the brand no longer has is gone');
    assert.match(again, /glass-on-photo-dark/, 'a list the approval does not give stays');
    assert.match(again, /hero-background/);
    assert.match(again, /logoSize:\n\s+width: 150/, 'no new logo: its size stays');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('an approval gives the colours whole, a new logo its own size or none, an icon variant over the file drawn', async () => {
  const root = mkdtempSync(join(tmpdir(), 'product-variables-whole-'));
  try {
    mkdirSync(join(root, 'frontend/public/brand/variants/icon-search'), { recursive: true });
    writeFileSync(join(root, 'frontend/public/brand/logo.png'), 'not a readable png');
    writeFileSync(
      join(root, 'frontend/public/brand/variants/icon-search/v2.svg'),
      '<svg>lens</svg>'
    );
    writeFileSync(
      join(root, 'product.variables.yaml'),
      [
        'version: 1',
        'identity:',
        '  name: Hata.to',
        'brand:',
        '  colors:',
        "    accent: '#ff0000'",
        "    primary: '#111111'",
        '  logo: frontend/public/brand/logo.svg',
        '  logoSize:',
        '    width: 150',
        '    height: 40',
        '  icons:',
        '    search:',
        '      primeIcon: search',
        '',
      ].join('\n')
    );
    const sync = new ProductVariablesSync({
      factoryRoot: FACTORY_ROOT,
      repoRoot: root,
      domain: 'booking',
      worktrees: { commitMain: async () => 'abc123' },
    });
    await sync.recordBrand({
      name: 'Hata.to',
      palette: { primary: '#5b3df5' },
      fonts: { heading: 'Montserrat', body: 'Inter' },
      logo: 'frontend/public/brand/logo.png',
      icons: [{ use: 'search', file: 'frontend/public/brand/variants/icon-search/v2.svg' }],
    });
    const recorded = readFileSync(join(root, 'product.variables.yaml'), 'utf8');
    assert.doesNotMatch(recorded, /accent/, 'a colour the brand no longer has is gone');
    assert.match(recorded, /primary: '#5b3df5'/);
    assert.doesNotMatch(recorded, /logoSize/, 'an unreadable new logo leaves the default size');
    const config = readFileSync(join(root, GeneratedFile.FrontendConfig), 'utf8');
    assert.match(config, /logoSize: \{\s+width: 180,\s+height: 48,?\s+\}/, "the Factory's default");
    assert.match(
      recorded,
      /search:\n\s+file: frontend\/public\/brand\/icons\/search\.svg/,
      'the variant replaces the PrimeIcon file the app draws by name'
    );
    assert.equal(
      readFileSync(join(root, 'frontend/public/brand/icons/search.svg'), 'utf8'),
      '<svg>lens</svg>'
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("a brand's surface replaces the Factory's default of the same utility whole", () => {
  const config = resolveConfig({
    global: { brand: { surfaces: { scrim: { text: '#ffffff', danger: '#ff9b9b' } } } },
    domain: {},
    product: { brand: { surfaces: { 'scrim-on-photo-dark': { text: '#f0ede6' } } } },
  });
  const brand = config['brand'];
  assert.deepEqual(
    brand && typeof brand === 'object' && !Array.isArray(brand) ? brand['surfaces'] : null,
    { 'scrim-on-photo-dark': { text: '#f0ede6' } }
  );
});

test("the page's language is the product's locale", () => {
  const index = '<!doctype html>\n<html lang="en">\n  <head></head>\n</html>\n';
  const outputs = renderOutputs(
    { global: {}, domain: {}, product: { identity: { locale: 'uk-UA' } } },
    path => (path === GeneratedFile.Index ? index : null)
  );
  assert.match(outputs.get(GeneratedFile.Index) ?? '', /<html lang="uk-UA">/);
  const withFrontend = renderOutputs(
    { global: {}, domain: {}, product: { identity: { locale: 'uk-UA' } } },
    path => (path === GeneratedFile.Theme ? "@import 'tailwindcss';\n" : null)
  );
  assert.match(
    withFrontend.get(GeneratedFile.LocaleData) ?? '',
    /import localeData from '@angular\/common\/locales\/uk';/,
    "the locale's formats: the one import Angular needs, never typed"
  );
});

test('the skill factory-defaults lists the current values of the defaults (no drift)', () => {
  assert.equal(
    writeDefaultsSkill({ factoryRoot: FACTORY_ROOT, domain: 'booking', check: true }),
    false,
    'run: node --experimental-transform-types apps/orchestrator/src/variables/generate.ts --docs'
  );
});

test('the values table keeps every character: `$`, backticks and pipes', () => {
  const block = renderValuesBlock(
    { version: 1, a: { set: ['$', '`', '\\', '|'], text: 'x$`y' } },
    {
      stay: { maxNights: 30 },
    }
  );
  assert.match(block, /\| `a\.set` +\| `` \$ ` \\ \\\| `` \|/);
  assert.match(block, /`domain\.stay\.maxNights` +\| `30` /);
  const skill = `before\n${renderValuesBlock({}, {})}\nafter`;
  assert.equal(placeValuesBlock(skill, block), `before\n${block}\nafter`);
});

test('the domain rules become one RuleId enum, the same in every layer', () => {
  const rules = [
    { id: 'BKG-INV-001', title: 'No overlapping active bookings' },
    { id: 'BKG-DESK-001', title: "The front desk's bookings" },
  ];
  const text = renderRuleIds(rules);
  assert.match(text, /export enum RuleId \{/);
  assert.match(text, /\/\*\* No overlapping active bookings \*\/\n {2}BkgInv001 = 'BKG-INV-001',/);
  assert.match(text, /BkgDesk001 = 'BKG-DESK-001',/);
  const outputs = renderOutputs({ ...variables({}), rules }, () => null);
  assert.equal(outputs.get(GeneratedFile.FrontendRules), text);
  assert.equal(outputs.get(GeneratedFile.BackendRules), text);
  assert.equal(outputs.get(GeneratedFile.QaRules), text);
});

test("a dark brand's theme names no colour of the skeleton that does not read on its page", () => {
  const dark = variables({ brand: { colors: { background: '#121212', text: '#f2f2f2' } } });
  const skeleton = { 'text-secondary': '#575757', background: '#f7f7f7', text: '#232323' };
  const block = renderThemeBlock({
    ...dark,
    global: { ...dark.global, brand: { colors: skeleton } },
  });
  assert.match(block, /--color-background: #121212;/);
  assert.match(block, /--color-text: #f2f2f2;/);
  const secondary = /--color-text-secondary: (#[0-9a-f]{6});/.exec(block)?.[1] ?? '';
  assert.ok(measureContrast(secondary, '#121212') >= 4.5, `text-secondary ${secondary} reads`);
});
