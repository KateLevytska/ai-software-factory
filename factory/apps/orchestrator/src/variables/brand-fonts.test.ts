// The brand's fonts (DEF-DS-08): one list of Google Fonts families, from which the Factory builds the
// theme's stacks, the links of the page's head and of the prototype, and the brand card's choice.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import {
  FontCategory,
  FontRole,
  findFontOption,
} from '../../../../packages/contracts/src/index.ts';
import {
  buildFontStylesheetUrl,
  describeFontChoice,
  FontLinkRel,
  listFontLinks,
  readFontList,
  resolveFonts,
  toFontList,
} from './brand-fonts.ts';
import { placeFontListBlock, renderFontListBlock } from './font-list-doc.ts';
import { generateProductFiles, writeFontListSkill } from './generate.ts';
import { printVoidTag } from './html-printer.ts';
import { GeneratedFile } from './product-variables.ts';

const FACTORY_ROOT = resolve(import.meta.dirname, '../../../..');
const LIST = readFontList(FACTORY_ROOT)!;
const INDEX = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
  </head>
  <body></body>
</html>
`;

test("the Factory's list: families by kind, each with its stack, loaded in one set of weights", () => {
  assert.ok(LIST.options.length >= 25, 'a real choice of fonts');
  assert.deepEqual(LIST.weights, [400, 500, 600, 700]);
  const families = LIST.options.map(option => option.family);
  assert.equal(new Set(families).size, families.length, 'each family once');
  assert.ok(!families.includes('Poppins'), 'Poppins has no Cyrillic');
  assert.deepEqual(findFontOption(LIST.options, 'Lora'), {
    family: 'Lora',
    category: FontCategory.Serif,
    stack: "'Lora', ui-serif, Georgia, serif",
  });
  assert.equal(
    findFontOption(LIST.options, 'Source Sans 3')?.stack,
    "'Source Sans 3', ui-sans-serif, system-ui, sans-serif",
    'a family with a digit is quoted, or CSS would not read it'
  );
  assert.equal(findFontOption(LIST.options, 'Comfortaa')?.category, FontCategory.Display);
});

test('a font value names its family: in any case, or as the first of an older stack', () => {
  assert.equal(findFontOption(LIST.options, ' open sans ')?.family, 'Open Sans');
  assert.equal(
    findFontOption(LIST.options, '"Montserrat", system-ui, sans-serif')?.family,
    'Montserrat'
  );
  assert.equal(findFontOption(LIST.options, 'Comic Sans MS'), undefined);
});

test('a wrong list stops the Factory instead of a guess', () => {
  const valid = {
    weights: [400],
    stylesheet: 'https://cdn.test/css2',
    files: 'https://files.test',
  };
  assert.throws(() => toFontList({ ...valid, weights: [] }), /weights must list whole numbers/);
  assert.throws(
    () => toFontList({ ...valid, categories: { serif: { families: ['Lora'] } } }),
    /categories\.serif\.fallback must be text/
  );
  assert.throws(() => toFontList({ ...valid, stylesheet: '' }), /stylesheet must be text/);
});

test("the brand's families, else the Factory's defaults: a family outside the list is never loaded", () => {
  const defaults = { heading: 'Montserrat', body: 'Montserrat' };
  const own = resolveFonts(LIST, { heading: 'Playfair Display', body: 'Inter' }, defaults);
  assert.equal(own[FontRole.Heading]?.family, 'Playfair Display');
  assert.equal(own[FontRole.Body]?.family, 'Inter');
  const outside = resolveFonts(LIST, { heading: 'Comic Sans MS' }, defaults);
  assert.equal(outside[FontRole.Heading]?.family, 'Montserrat', "the Factory's default instead");
  assert.equal(outside[FontRole.Body]?.family, 'Montserrat');
  assert.deepEqual(resolveFonts(undefined, defaults, defaults), {}, 'no list, no fonts');
});

test('the css2 address: every family once, spaces as +, the weights of the list, swap, no subset', () => {
  const url = buildFontStylesheetUrl(LIST, ['Open Sans', 'Lora', 'Open Sans']);
  assert.equal(
    url,
    'https://fonts.googleapis.com/css2?family=Open+Sans:wght@400;500;600;700&family=Lora:wght@400;500;600;700&display=swap'
  );
  assert.doesNotMatch(url, /subset=/, 'css2 serves Cyrillic by unicode-range, not by a subset');
});

test("the page's links: early connections to the CDN and its files, then the stylesheet", () => {
  const links = listFontLinks(LIST, ['Inter']);
  assert.deepEqual(
    links.map(link => [link.rel, link.href, link.crossorigin ?? false]),
    [
      [FontLinkRel.Preconnect, 'https://fonts.googleapis.com', false],
      [FontLinkRel.Preconnect, 'https://fonts.gstatic.com', true],
      [FontLinkRel.Stylesheet, buildFontStylesheetUrl(LIST, ['Inter']), false],
    ]
  );
  assert.deepEqual(listFontLinks(LIST, []), [], 'no family, no links');
});

test('the brand card offers every font of the list and one stylesheet that loads them all', () => {
  const choice = describeFontChoice(LIST);
  assert.equal(choice.options.length, LIST.options.length);
  for (const option of LIST.options)
    assert.ok(choice.stylesheet.includes(`family=${option.family.replace(/ /g, '+')}:`));
});

test('a tag is printed as Prettier prints it: one line when it fits, else one attribute per line', () => {
  assert.equal(
    printVoidTag('link', [{ name: 'rel', value: 'preconnect' }, { name: 'crossorigin' }], '  '),
    '  <link rel="preconnect" crossorigin />'
  );
  const href = `https://fonts.googleapis.com/css2?${'family=Inter&'.repeat(8)}display=swap`;
  assert.equal(
    printVoidTag(
      'link',
      [
        { name: 'rel', value: 'stylesheet' },
        { name: 'href', value: href },
      ],
      '    '
    ),
    `    <link\n      rel="stylesheet"\n      href="${href}"\n    />`
  );
});

test("generate writes the fonts' links into index.html and product-values.json from brand.fonts", () => {
  const root = mkdtempSync(join(tmpdir(), 'brand-fonts-'));
  try {
    mkdirSync(join(root, 'frontend/src'), { recursive: true });
    writeFileSync(join(root, GeneratedFile.Theme), "@import 'tailwindcss';\n");
    writeFileSync(join(root, GeneratedFile.Index), INDEX);
    writeFileSync(
      join(root, 'product.variables.yaml'),
      'version: 1\nidentity:\n  name: Hotel Booking\n  locale: uk-UA\nbrand:\n  fonts:\n    heading: Playfair Display\n    body: Inter\n'
    );
    const options = { factoryRoot: FACTORY_ROOT, repoRoot: root, domain: 'booking' };
    generateProductFiles({ ...options, check: false });
    const index = readFileSync(join(root, GeneratedFile.Index), 'utf8');
    const url = buildFontStylesheetUrl(LIST, ['Playfair Display', 'Inter']);
    assert.match(index, /<html lang="uk-UA">/, 'the language and the fonts, both generated');
    assert.match(index, /<title>Hotel Booking<\/title>/, "the page's title from identity.name");
    assert.match(
      index,
      /<link rel="icon" type="image\/svg\+xml" href="\/brand\/favicon\.svg" \/>/,
      'its icon from brand.favicon, as the app serves it'
    );
    assert.ok(index.includes(`href="${url}"`), 'the heading first, then the body');
    const values = JSON.parse(readFileSync(join(root, GeneratedFile.MockupValues), 'utf8')) as {
      readonly locale?: string;
      readonly fonts?: unknown;
    };
    assert.equal(values.locale, 'uk-UA', "the prototype's page language");
    assert.deepEqual(values.fonts, {
      heading: 'Playfair Display',
      body: 'Inter',
      links: listFontLinks(LIST, ['Playfair Display', 'Inter']),
    });
    const theme = readFileSync(join(root, GeneratedFile.Theme), 'utf8');
    assert.match(theme, /--font-heading: 'Playfair Display', ui-serif, Georgia, serif;/);
    assert.deepEqual(generateProductFiles({ ...options, check: true }), [], 'no drift');
    writeFileSync(
      join(root, 'product.variables.yaml'),
      'version: 1\nidentity:\n  locale: uk-UA\nbrand:\n  fonts:\n    heading: Lora\n    body: Lora\n'
    );
    assert.ok(
      generateProductFiles({ ...options, check: true }).includes(GeneratedFile.Index),
      'a new font regenerates the head'
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('the skill brand-design lists the fonts of the list (no drift), by kind', () => {
  assert.equal(
    writeFontListSkill({ factoryRoot: FACTORY_ROOT, check: true }),
    false,
    'run: node --experimental-transform-types apps/orchestrator/src/variables/generate.ts --docs'
  );
  const block = renderFontListBlock(LIST);
  assert.match(block, /- `serif` \(then `ui-serif, Georgia, serif`\): Playfair Display, Lora/);
  assert.match(block, /weights 400, 500, 600, 700/);
  assert.equal(placeFontListBlock('no block here', block), null);
});
