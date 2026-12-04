import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findRepeatedVariables, readProductConfig } from './product-variables.mjs';

const CONFIG = `// Generated
export const PRODUCT_CONFIG = {
  identity: { name: 'Hata.to', currency: 'UAH' },
  brand: { colors: { background: '#f7f7f7' }, scheme: 'complementary', icons: { 'amenity-wifi': { primeIcon: 'wifi' } } },
  photos: { maxUploadBytes: 2097152, formats: ['image/webp'] },
  domain: { stay: { maxNights: 30, windowDays: 365 }, pages: { staff: 10 } },
  fields: { longTextMaxLength: 500 },
} as const;
`;

const check = sources =>
  findRepeatedVariables({
    files: ['src/core/product.config.ts', ...Object.keys(sources)],
    read: file => (file === 'src/core/product.config.ts' ? CONFIG : sources[file]),
  }).map(finding => `${finding.file}:${finding.line} ${finding.message.split(' (')[0]}`);

test('the generated config reads as its leaves', () => {
  const leaves = readProductConfig(CONFIG);
  assert.deepEqual(
    leaves.find(leaf => leaf.path.join('.') === 'domain.stay.maxNights'),
    { path: ['domain', 'stay', 'maxNights'], value: 30 }
  );
  assert.equal(
    leaves.some(leaf => leaf.path.at(-1) === 'formats'),
    false,
    'lists are not compared'
  );
});

test("a setting with a variable's name, or its value and a word of its name, is a second home", () => {
  const found = check({
    'src/core/config.ts': "const DEFAULTS = {\n  currency: 'EUR',\n  maxNights: 30,\n};\n",
    'src/feature/x.config.ts':
      'export const X = {\n  maxBytes: 5_242_880,\n  pageSize: 10,\n  commentLength: 500,\n};\n',
  });
  assert.deepEqual(found, [
    "src/core/config.ts:2 currency = 'EUR' repeats the product's variable PRODUCT_CONFIG.identity.currency",
    "src/core/config.ts:3 maxNights = 30 repeats the product's variable PRODUCT_CONFIG.domain.stay.maxNights",
    "src/feature/x.config.ts:3 pageSize = 10 repeats the product's variable PRODUCT_CONFIG.domain.pages.staff",
    "src/feature/x.config.ts:4 commentLength = 500 repeats the product's variable PRODUCT_CONFIG.fields.longTextMaxLength",
  ]);
});

test('unrelated settings, tests, enums and a product without its config pass', () => {
  assert.deepEqual(
    check({
      'src/a.ts': 'const timeout = 30;\nconst retries = 10;\nconst label = "Hata.to";\n',
      'src/a.spec.ts': 'const maxNights = 30;\n',
      'src/b.enum.ts': "export enum Currency { Uah = 'UAH' }\n",
      'src/app.ts': "const securitySchemes = { bearer: { type: 'http', scheme: 'bearer' } };\n",
      'src/core/amenity.ts': "export enum Amenity {\n  Wifi = 'wifi',\n  Pool = 'pool',\n}\n",
    }),
    []
  );
  assert.deepEqual(
    findRepeatedVariables({ files: ['src/a.ts'], read: () => 'const maxNights = 30;' }),
    []
  );
});

test("a theme token's reference reads the variable; its value written again is a second home", () => {
  assert.deepEqual(
    check({
      'src/core/theme/app-preset.ts':
        "const colorScheme = {\n  background: 'var(--color-canvas)',\n  surface: 'var(--color-surface)',\n};\n",
    }),
    []
  );
  assert.deepEqual(
    check({ 'src/core/theme/app-preset.ts': "const scheme = {\n  background: '#f7f7f7',\n};\n" }),
    [
      "src/core/theme/app-preset.ts:2 background = '#f7f7f7' repeats the product's variable PRODUCT_CONFIG.brand.colors.background",
    ]
  );
});
