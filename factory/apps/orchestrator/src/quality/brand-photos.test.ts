import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { BrandPhotoUse, GateOutcome, PhotoSide } from '../../../../packages/contracts/src/index.ts';
import {
  ColourExceptionReason,
  ColourRole,
  HarmonyScheme,
  ThemeMode,
  type BrandSurface,
} from '../../../../packages/contracts/src/colour.ts';
import { brandAssetsGate } from './consistency-gates.ts';
import type { Brand } from '../runtime/provider.ts';
import { listPatternKinds } from '../context/factory-knowledge.ts';

const PHOTO = 'frontend/public/brand/auth-background.webp';

/** A product repository whose brand folder holds a logo, a favicon and the owner's photo. */
function createRepository(): string {
  const root = mkdtempSync(join(tmpdir(), 'brand-photos-'));
  mkdirSync(join(root, 'frontend', 'public', 'brand'), { recursive: true });
  writeFileSync(join(root, 'frontend/public/brand/logo.svg'), '<svg viewBox="0 0 1 1"></svg>');
  writeFileSync(join(root, 'frontend/public/brand/favicon.svg'), '<svg viewBox="0 0 1 1"></svg>');
  writeFileSync(join(root, PHOTO), 'photo');
  // A raster copy of the favicon is an icon for devices, never a photo without a slot (run-9).
  writeFileSync(join(root, 'frontend/public/brand/favicon.png'), 'icon');
  return root;
}

/** Text and the main action on the page, and a form laid over the photos. */
const SURFACES: readonly BrandSurface[] = [
  {
    name: 'page',
    theme: ThemeMode.Light,
    background: 'background',
    colours: {
      [ColourRole.Text]: '#292929',
      [ColourRole.Primary]: 'primary',
      [ColourRole.TextInverse]: '#ffffff',
    },
  },
  {
    name: 'over-photo',
    theme: ThemeMode.Light,
    background: 'scrim',
    colours: { [ColourRole.Text]: '#ffffff' },
  },
];

const buildBrand = (
  photos?: Brand['photos'],
  palette: Brand['palette'] = { primary: '#1f4e79', scrim: '#0b0f14', background: '#ffffff' },
  surfaces: readonly BrandSurface[] = SURFACES
): Brand => ({
  name: 'Hotel',
  palette,
  fonts: { heading: 'Montserrat', body: 'Inter' },
  logo: 'frontend/public/brand/logo.svg',
  favicon: 'frontend/public/brand/favicon.svg',
  icons: [{ use: 'search rooms', primeIcon: 'search' }],
  surfaces,
  harmony: { scheme: HarmonyScheme.Complementary },
  ...(photos ? { photos } : {}),
});

const judge = (brand: Brand) => brandAssetsGate({ brand, changedFiles: [] }, createRepository());

test('brand photos: a provided photo fills a page slot with its sides named', () => {
  const verdict = judge(
    buildBrand([
      {
        use: BrandPhotoUse.AuthBackground,
        file: PHOTO,
        focus: PhotoSide.Right,
        contentSide: PhotoSide.Left,
      },
    ])
  );
  assert.equal(verdict.outcome, GateOutcome.Pass, verdict.detail);
});

test('brand photos: a brand with photos names the overlay colour laid over them', () => {
  const photos = [
    {
      use: BrandPhotoUse.HeroBackground,
      file: PHOTO,
      focus: PhotoSide.Right,
      contentSide: PhotoSide.Left,
    },
  ];
  const verdict = judge(buildBrand(photos, { primary: '#1f4e79' }));
  assert.equal(verdict.outcome, GateOutcome.Fail);
  assert.match(verdict.detail, /palette: scrim missing/);
});

test('brand photos: a provided photo nobody places fails the gate', () => {
  const verdict = judge(buildBrand());
  assert.equal(verdict.outcome, GateOutcome.Fail);
  assert.match(verdict.detail, /auth-background\.webp: provided but fills no page slot/);
  assert.doesNotMatch(verdict.detail, /favicon\.png/);
});

test('brand photos: content may not cover the subject of the photo', () => {
  const verdict = judge(
    buildBrand([
      {
        use: BrandPhotoUse.AuthBackground,
        file: PHOTO,
        focus: PhotoSide.Right,
        contentSide: PhotoSide.Right,
      },
    ])
  );
  assert.equal(verdict.outcome, GateOutcome.Fail);
  assert.match(verdict.detail, /content would cover the subject/);
});

test('ui brief: a page pattern brings the row of its skills, a task without one brings none', () => {
  assert.deepEqual(listPatternKinds({ ui: { pattern: 'auth-split' } }), [
    'Page pattern auth-split',
  ]);
  assert.deepEqual(listPatternKinds({}), []);
});

test('brand colours: a brand without surfaces or a scheme is sent back to name them', () => {
  const { surfaces: _surfaces, harmony: _harmony, ...bare } = buildBrand();
  const verdict = judge(bare);
  assert.equal(verdict.outcome, GateOutcome.Fail);
  assert.match(verdict.detail, /surfaces: name every surface/);
  assert.match(verdict.detail, /harmony: name the palette's scheme/);
});

test('brand colours: an unreadable pair names the surface, the ratio and a colour that would pass', () => {
  const glass: BrandSurface = {
    name: 'glass-on-photo',
    theme: ThemeMode.Light,
    background: '#cfcbc7',
    colours: { [ColourRole.Text]: '#292929', [ColourRole.OutlinedAction]: 'primary' },
  };
  const verdict = judge(
    buildBrand(undefined, { primary: '#d6196f', scrim: '#0b0f14' }, [...SURFACES, glass])
  );
  assert.equal(verdict.outcome, GateOutcome.Fail);
  assert.match(
    verdict.detail,
    /contrast: outlined-action #d6196f on glass-on-photo \(light, #cfcbc7\) is [\d.]+:1, needs 4\.5:1; e\.g\. primary → #[0-9a-f]{6}/
  );
});

test('brand colours: a colour off the scheme passes only with a reason', () => {
  const palette = {
    primary: '#1f4e79',
    scrim: '#0b0f14',
    background: '#ffffff',
    highlight: '#16a34a',
  };
  const photos = [
    {
      use: BrandPhotoUse.AuthBackground,
      file: PHOTO,
      focus: PhotoSide.Right,
      contentSide: PhotoSide.Left,
    },
  ];
  const stray = judge(buildBrand(photos, palette));
  assert.equal(stray.outcome, GateOutcome.Fail);
  assert.match(stray.detail, /harmony: highlight #16a34a is \d+° off the complementary scheme/);
  const explained = judge({
    ...buildBrand(photos, palette),
    harmony: {
      scheme: HarmonyScheme.Complementary,
      exceptions: [
        { colour: 'highlight', reason: ColourExceptionReason.OwnerLogo, note: 'the logo leaf' },
      ],
    },
  });
  assert.equal(explained.outcome, GateOutcome.Pass, explained.detail);
});

test('brand colours: an accent of the danger’s hue is sent back; the owner’s own pick passes (run-9)', () => {
  const photos = [
    {
      use: BrandPhotoUse.AuthBackground,
      file: PHOTO,
      focus: PhotoSide.Right,
      contentSide: PhotoSide.Left,
    },
  ];
  const red = {
    primary: '#c8102e',
    accent: '#a30b0b',
    danger: '#b91c1c',
    scrim: '#0b0f14',
    background: '#ffffff',
  };
  const monochrome = {
    ...buildBrand(photos, red),
    harmony: { scheme: HarmonyScheme.Monochromatic },
  };
  const warning = judge(monochrome);
  assert.equal(warning.outcome, GateOutcome.Fail);
  assert.match(warning.detail, /danger: accent #a30b0b is \d+° from danger #b91c1c \(needs 30°\)/);
  const owners = judge({
    ...monochrome,
    harmony: {
      scheme: HarmonyScheme.Monochromatic,
      exceptions: [{ colour: 'accent', reason: ColourExceptionReason.OwnerLogo, note: 'her pick' }],
    },
  });
  assert.doesNotMatch(owners.detail, /danger: accent/);
});

test('brand colours: the pages lie on background, the colour the owner may change at the first approval', () => {
  const photos = [
    {
      use: BrandPhotoUse.AuthBackground,
      file: PHOTO,
      focus: PhotoSide.Right,
      contentSide: PhotoSide.Left,
    },
  ];
  const withoutBackground = { primary: '#1f4e79', scrim: '#0b0f14' };
  const palette = { ...withoutBackground, background: '#ffffff' };
  assert.match(judge(buildBrand(photos, withoutBackground)).detail, /palette: background missing/);
  const hexPage = judge(
    buildBrand(photos, palette, [{ ...SURFACES[0]!, background: '#ffffff' }, SURFACES[1]!])
  );
  assert.match(hexPage.detail, /the page of the light theme lies on background/);
  const onBackground = judge(buildBrand(photos, palette));
  assert.equal(onBackground.outcome, GateOutcome.Pass, onBackground.detail);
});

test('brand colours: a pair over the photos keeps a margin above its floor (run-11, R-23)', () => {
  // #767676 on white is 4.54:1: it passes on a page, not over a photo, which is lighter in places.
  const thin: BrandSurface = {
    name: 'glass-over-photo',
    theme: ThemeMode.Light,
    background: 'scrim',
    colours: { [ColourRole.Text]: '#767676' },
  };
  const verdict = judge(buildBrand(undefined, { scrim: '#ffffff' }, [...SURFACES, thin]));
  assert.equal(verdict.outcome, GateOutcome.Fail);
  assert.match(
    verdict.detail,
    /contrast: text #767676 on glass-over-photo \(light, over the photos\) is 4\.5\d?:1, needs 5:1 there/
  );
});
