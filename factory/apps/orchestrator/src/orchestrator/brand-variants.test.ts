import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  BrandCorners,
  BrandFieldLabels,
  BrandFile,
  type BrandVariant,
  type ProductDecision,
} from '../../../../packages/contracts/src/index.ts';
import { HarmonyScheme } from '../../../../packages/contracts/src/colour.ts';
import type { Brand } from '../runtime/provider.ts';
import { applyBrandVariant, applyChosenVariants, CHOSEN_VARIANT_PREFIX } from './brand-variants.ts';
import {
  describeColourDecision,
  describeFontsAnswer,
  describeLookDecision,
  describeOwnFileDecision,
  describeRenameAnswer,
  describeSchemeDecision,
  FONTS_DECISION_ID,
  RENAME_DECISION_ID,
} from './brand-decisions.ts';

const BRAND: Brand = {
  name: 'Pink Winners',
  palette: { primary: '#008209' },
  fonts: { heading: 'Montserrat', body: 'Inter' },
  logo: 'frontend/public/brand/logo.svg',
  favicon: 'frontend/public/brand/favicon.svg',
  icons: [{ use: 'feature balcony', primeIcon: 'home' }],
};

const VARIANTS: Readonly<Record<string, readonly BrandVariant[]>> = {
  'R-D-01-variants-2': [
    {
      id: 'v3',
      file: 'frontend/public/brand/variants/logo/v3.svg',
      favicon: 'frontend/public/brand/variants/favicon/logo-v3.svg',
      palette: { primary: '#a8164f' },
      note: 'pink trophy',
    },
  ],
  'R-D-01-variants-3': [
    { id: 'v2', file: 'frontend/public/brand/variants/icon-feature-balcony/v2.svg', note: 'rail' },
  ],
};

interface Choice {
  readonly item: string;
  readonly runId: string;
  readonly variantId: string;
  readonly ts: string;
}

const choose = ({ item, runId, variantId, ts }: Choice): ProductDecision => ({
  taskId: 'D-01',
  runId,
  ts,
  questionId: `${CHOSEN_VARIANT_PREFIX}${item}`,
  question: `Brand ${item}`,
  answer: `variant ${variantId}: chosen by the product owner on the brand card; keep it`,
});

const readVariants = (runId: string): readonly BrandVariant[] => VARIANTS[runId] ?? [];

test('the brand keeps every variant the owner chose, whatever the designer last returned', () => {
  const decisions = [
    choose({
      item: 'logo',
      runId: 'R-D-01-variants-2',
      variantId: 'v3',
      ts: '2026-11-24T12:13:13Z',
    }),
    choose({
      item: 'icon:feature balcony',
      runId: 'R-D-01-variants-3',
      variantId: 'v2',
      ts: '2026-11-24T12:20:32Z',
    }),
    {
      ...choose({
        item: 'logo',
        runId: 'R-D-01-variants-2',
        variantId: 'v3',
        ts: '2026-11-24T12:00:00Z',
      }),
      taskId: 'D-09',
    },
  ];
  const brand = applyChosenVariants(BRAND, { brandTaskId: 'D-01', decisions, readVariants });
  assert.equal(
    brand.logo,
    'frontend/public/brand/variants/logo/v3.svg',
    'run-10: not the old logo'
  );
  assert.equal(brand.favicon, 'frontend/public/brand/variants/favicon/logo-v3.svg');
  assert.equal(brand.palette['primary'], '#a8164f', 'the logo brings its colours');
  assert.deepEqual(brand.icons, [
    { use: 'feature balcony', file: 'frontend/public/brand/variants/icon-feature-balcony/v2.svg' },
  ]);
});

test('the latest choice of an item wins, and a variant no run drew changes nothing', () => {
  const decisions = [
    choose({
      item: 'logo',
      runId: 'R-D-01-variants-2',
      variantId: 'v3',
      ts: '2026-11-24T12:18:38Z',
    }),
    choose({
      item: 'logo',
      runId: 'R-D-01-variants-9',
      variantId: 'v1',
      ts: '2026-11-24T12:19:00Z',
    }),
  ];
  const brand = applyChosenVariants(BRAND, { brandTaskId: 'D-01', decisions, readVariants });
  assert.equal(brand.logo, 'frontend/public/brand/variants/logo/v3.svg');
  assert.deepEqual(
    applyChosenVariants(BRAND, { brandTaskId: 'D-01', decisions: [], readVariants }),
    BRAND
  );
});

test('a logo variant brings the name its wordmark reads; without one the name stays (run-12)', () => {
  const file = 'frontend/public/brand/variants/logo/v1.svg';
  const renamed = applyBrandVariant(BRAND, 'logo', { id: 'v1', file, name: 'PickMe' });
  assert.equal(renamed.name, 'PickMe', 'the approval writes it into identity.name');
  assert.equal(renamed.logo, file);
  assert.equal(applyBrandVariant(BRAND, 'logo', { id: 'v2', file }).name, BRAND.name);
  assert.equal(
    applyBrandVariant(BRAND, 'favicon', { id: 'v3', file, name: 'PickMe' }).name,
    BRAND.name,
    'only a logo names the product'
  );
});

test("the owner's decisions apply in time order: a rename after taking a logo variant wins (run-12)", () => {
  const variants: Readonly<Record<string, readonly BrandVariant[]>> = {
    'R-D-01-variants-4': [
      { id: 'v1', file: 'frontend/public/brand/variants/logo/v1.svg', name: 'PickMe' },
    ],
  };
  const readNamedVariants = (runId: string): readonly BrandVariant[] => variants[runId] ?? [];
  const takeLogo = choose({
    item: 'logo',
    runId: 'R-D-01-variants-4',
    variantId: 'v1',
    ts: '2026-11-30T10:00:00Z',
  });
  const rename = (ts: string): ProductDecision => ({
    taskId: 'D-01',
    runId: 'R-D-01-2',
    ts,
    questionId: RENAME_DECISION_ID,
    question: "The product's name",
    answer: describeRenameAnswer('Nova Stay', 'PickMe'),
  });
  const renamedLater = applyChosenVariants(BRAND, {
    brandTaskId: 'D-01',
    decisions: [rename('2026-11-30T10:05:00Z'), takeLogo],
    readVariants: readNamedVariants,
  });
  assert.equal(renamedLater.name, 'Nova Stay', 'the later rename wins over the variant');
  assert.equal(renamedLater.logo, 'frontend/public/brand/variants/logo/v1.svg', 'the logo stays');
  const variantLater = applyChosenVariants(BRAND, {
    brandTaskId: 'D-01',
    decisions: [rename('2026-11-30T09:55:00Z'), takeLogo],
    readVariants: readNamedVariants,
  });
  assert.equal(variantLater.name, 'PickMe', 'a variant taken after the rename names the product');
  const otherTask = applyChosenVariants(BRAND, {
    brandTaskId: 'D-01',
    decisions: [{ ...rename('2026-11-30T10:05:00Z'), taskId: 'D-09' }],
    readVariants: readNamedVariants,
  });
  assert.equal(otherTask.name, BRAND.name, "another task's rename is not this brand's");
});

test("the fonts the owner chose on the card hold over the designer's later brand (DEF-DS-08)", () => {
  const chooseFonts = (heading: string, body: string, ts: string): ProductDecision => ({
    taskId: 'D-01',
    runId: 'R-D-01-1',
    ts,
    questionId: FONTS_DECISION_ID,
    question: "The brand's heading and body fonts",
    answer: describeFontsAnswer({ heading, body }, BRAND.fonts),
  });
  const readNoVariants = (): readonly BrandVariant[] => [];
  const chosen = applyChosenVariants(BRAND, {
    brandTaskId: 'D-01',
    decisions: [
      chooseFonts('Source Sans 3', 'Lora', '2026-12-01T10:05:00Z'),
      chooseFonts('Playfair Display', 'Inter', '2026-12-01T10:00:00Z'),
    ],
    readVariants: readNoVariants,
  });
  assert.deepEqual(chosen.fonts, { heading: 'Source Sans 3', body: 'Lora' }, 'her latest choice');
  assert.equal(chosen.name, BRAND.name, 'nothing else changes');
  const otherTask = applyChosenVariants(BRAND, {
    brandTaskId: 'D-01',
    decisions: [{ ...chooseFonts('Lora', 'Lora', '2026-12-01T10:00:00Z'), taskId: 'D-09' }],
    readVariants: readNoVariants,
  });
  assert.deepEqual(otherTask.fonts, BRAND.fonts, "another task's fonts are not this brand's");
});

test('her colours, scheme, look and own files are read back from her decisions, the later winning (final audit)', () => {
  const decide = (
    ts: string,
    decision: Pick<ProductDecision, 'questionId' | 'question' | 'answer'>
  ): ProductDecision => ({ taskId: 'D-01', runId: 'R-D-01-1', ts, ...decision });
  const look = {
    corners: BrandCorners.Square,
    backdropBlurPx: 6,
    fieldLabels: BrandFieldLabels.Hidden,
  };
  const chosen = applyChosenVariants(BRAND, {
    brandTaskId: 'D-01',
    decisions: [
      decide('2026-12-01T10:05:00Z', describeColourDecision('primary', '#1F4E79', '#e0e000')),
      decide('2026-12-01T10:00:00Z', describeColourDecision('primary', '#e0e000', '#008209')),
      decide('2026-12-01T10:00:00Z', describeSchemeDecision(HarmonyScheme.Triadic, 'analogous')),
      decide('2026-12-01T10:00:00Z', describeLookDecision(look)),
      decide(
        '2026-12-01T10:00:00Z',
        describeOwnFileDecision(BrandFile.Logo, 'frontend/public/brand/logo.png')
      ),
    ],
    readVariants: () => [],
  });
  assert.equal(chosen.palette['primary'], '#1f4e79', 'her later colour, the designer’s value back');
  assert.equal(chosen.harmony?.scheme, HarmonyScheme.Triadic);
  assert.deepEqual(chosen.look, look);
  assert.equal(chosen.logo, 'frontend/public/brand/logo.png');
  assert.equal(chosen.favicon, BRAND.favicon, 'what she did not decide stays the designer’s');
});
