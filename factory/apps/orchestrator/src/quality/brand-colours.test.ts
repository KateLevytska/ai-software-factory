// The brand's colour rules (packages/contracts/src/colour.ts): WCAG contrast of every pair on a
// surface, the palette's harmony in OKLCH and the colour suggested instead of an owner's pick.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  ColourExceptionReason,
  ColourRole,
  HarmonyScheme,
  ThemeMode,
  checkDangerDistinction,
  checkHarmony,
  checkSurfaceContrast,
  fromOklch,
  listFittingSchemes,
  listUnknownColours,
  measureContrast,
  measureHueDistance,
  measureWheelHue,
  readSurfaceColours,
  readThemeColours,
  rotateWheelHue,
  shiftForHover,
  suggestColour,
  toOklch,
  type BrandSurface,
} from '../../../../packages/contracts/src/colour.ts';

const PALETTE = {
  primary: '#d6196f',
  neutral: '#292929',
  background: '#ffffff',
  glass: '#cfcbc7',
  danger: '#b91c1c',
};

const CANVAS: BrandSurface = {
  name: 'page',
  theme: ThemeMode.Light,
  background: 'background',
  colours: {
    [ColourRole.Text]: 'neutral',
    [ColourRole.Primary]: 'primary',
    [ColourRole.TextInverse]: '#ffffff',
    [ColourRole.Danger]: 'danger',
  },
};

/** The room offer of run-6: a pink outlined button on a grey glass card over a photo. */
const GLASS: BrandSurface = {
  name: 'glass-on-photo',
  theme: ThemeMode.Light,
  background: 'glass',
  colours: { [ColourRole.Text]: 'neutral', [ColourRole.OutlinedAction]: 'primary' },
};

test('contrast: black on white is 21:1, a mid grey on white just misses 4.5:1', () => {
  assert.equal(measureContrast('#000000', '#ffffff'), 21);
  assert.equal(measureContrast('#fff', '#000'), 21);
  assert.ok(measureContrast('#777777', '#ffffff') < 4.5);
  assert.ok(measureContrast('#767676', '#ffffff') >= 4.5);
});

test('OKLCH: white has full lightness and no chroma; a colour survives the round trip', () => {
  const white = toOklch('#ffffff');
  assert.ok(Math.abs(white.lightness - 1) < 0.001);
  assert.ok(white.chroma < 0.001);
  for (const hex of ['#d6196f', '#1f4e79', '#15803d', '#b45309'])
    assert.equal(fromOklch(toOklch(hex)), hex);
  assert.equal(measureHueDistance(350, 10), 20);
});

test('wheel: hues are read and turned on the HSL wheel designers use', () => {
  assert.equal(Math.round(measureWheelHue('#1f4e79')), 209);
  assert.equal(measureWheelHue('#808080'), 0);
  assert.equal(rotateWheelHue('#ff0000', 120), '#00ff00');
  assert.equal(rotateWheelHue('#ff0000', 480), '#00ff00');
});

test('surfaces: the pairs that pass stay silent; the outlined pink on grey glass is reported with its colours', () => {
  assert.deepEqual(checkSurfaceContrast(PALETTE, [CANVAS]), []);
  const [finding] = checkSurfaceContrast(PALETTE, [GLASS]);
  assert.equal(finding?.role, ColourRole.OutlinedAction);
  assert.deepEqual(finding?.colours, ['primary', 'glass']);
  assert.equal(finding?.required, 4.5);
  assert.ok((finding?.ratio ?? 99) < 4.5);
});

test('surfaces: the label of a filled action is measured against the action, not the surface', () => {
  const pale = { ...PALETTE, primary: '#f8a8c8' };
  const [finding] = checkSurfaceContrast(pale, [CANVAS]);
  assert.equal(finding?.role, ColourRole.Primary);
  const labels = checkSurfaceContrast(pale, [CANVAS]).filter(
    item => item.role === ColourRole.TextInverse
  );
  assert.equal(labels[0]?.background, '#f8a8c8');
});

test('surfaces: a reference that is neither a palette name nor a hex colour is listed', () => {
  const broken = { ...GLASS, colours: { [ColourRole.Text]: 'ink' } };
  assert.deepEqual(listUnknownColours(PALETTE, [broken]), ['ink']);
});

test('harmony: a complementary accent fits, a stray green does not; neutrals and semantic colours never count', () => {
  const palette = { primary: '#1f4e79', accent: '#c2410c', neutral: '#3f4a54', success: '#15803d' };
  assert.deepEqual(checkHarmony(palette, { scheme: HarmonyScheme.Complementary }), []);
  const findings = checkHarmony(
    { ...palette, highlight: '#16a34a' },
    { scheme: HarmonyScheme.Complementary }
  );
  assert.deepEqual(
    findings.map(finding => finding.colour),
    ['highlight']
  );
  assert.ok((findings[0]?.hueOffset ?? 0) > 30);
});

test('harmony: a colour named in the exceptions with a reason is not reported', () => {
  const palette = { primary: '#1f4e79', highlight: '#16a34a' };
  const exceptions = [
    { colour: 'highlight', reason: ColourExceptionReason.OwnerLogo, note: 'the leaf of the logo' },
  ];
  assert.deepEqual(checkHarmony(palette, { scheme: HarmonyScheme.Analogous, exceptions }), []);
});

test('suggestion: the colour nearest the owner’s pick that keeps every pair it is in readable', () => {
  const suggested = suggestColour(PALETTE, [GLASS], undefined, 'primary');
  assert.ok(suggested);
  assert.deepEqual(checkSurfaceContrast({ ...PALETTE, primary: suggested }, [GLASS]), []);
  assert.ok(measureHueDistance(toOklch(suggested).hue, toOklch(PALETTE.primary).hue) < 10);
});

test('suggestion: a stray colour is turned into the scheme as well as made readable', () => {
  const palette = { primary: '#1f4e79', canvas: '#ffffff', accent: '#16a34a' };
  const surface: BrandSurface = {
    name: 'canvas',
    theme: ThemeMode.Light,
    background: 'canvas',
    colours: { [ColourRole.Link]: 'accent' },
  };
  const harmony = { scheme: HarmonyScheme.Complementary };
  const suggested = suggestColour(palette, [surface], harmony, 'accent');
  assert.ok(suggested);
  assert.deepEqual(checkHarmony({ ...palette, accent: suggested }, harmony), []);
  assert.deepEqual(checkSurfaceContrast({ ...palette, accent: suggested }, [surface]), []);
});

test('the page surface gives the theme its tokens, by the same names (run-8 BUG-38)', () => {
  assert.deepEqual(readThemeColours(PALETTE, [GLASS, CANVAS]), {
    text: '#292929',
    danger: '#b91c1c',
    primary: '#d6196f',
    'text-inverse': '#ffffff',
  });
  assert.deepEqual(readThemeColours(PALETTE, [GLASS]), {}, 'no page: the skeleton keeps its own');
});

test('every other light surface keeps its colours as hex, the page left to the theme tokens', () => {
  const surfaces = readSurfaceColours(PALETTE, [GLASS, CANVAS]);
  assert.deepEqual(Object.keys(surfaces), [GLASS.name]);
  const glass = surfaces[GLASS.name] ?? {};
  assert.equal(glass['background'], '#cfcbc7', 'a palette name becomes its hex');
  assert.equal(
    glass['outlined-action'],
    '#d6196f',
    "the designer's outlined action reaches product.variables.yaml, so on-glass draws it"
  );
  assert.ok(Object.values(glass).every(value => /^#[0-9a-f]{6}$/.test(value)));
});

test('hover: one lightness step darker; a very dark colour gets lighter instead', () => {
  const blue = toOklch('#1f4e79');
  const hover = toOklch(shiftForHover('#1f4e79', 0.08, 0.3));
  assert.ok(Math.abs(blue.lightness - 0.08 - hover.lightness) < 0.01);
  assert.ok(Math.abs(blue.hue - hover.hue) < 2, 'the same hue');
  const black = toOklch(shiftForHover('#111111', 0.08, 0.3));
  assert.ok(black.lightness > toOklch('#111111').lightness);
});

test('danger: an accent of the danger’s hue reads as a warning; another hue or a grey does not (run-9)', () => {
  const red = { primary: '#c8102e', accent: '#a30b0b', danger: '#b91c1c' };
  assert.deepEqual(
    checkDangerDistinction(red).map(finding => [finding.colour, finding.hueDistance < 30]),
    [['accent', true]]
  );
  assert.deepEqual(checkDangerDistinction({ ...red, accent: '#0b60a2' }), [], 'a blue accent');
  assert.deepEqual(checkDangerDistinction({ ...red, accent: '#4a4a4a' }), [], 'a grey accent');
  assert.deepEqual(
    checkDangerDistinction({ primary: '#c8102e' }),
    [],
    'no danger, nothing to compare'
  );
});

test('schemes: a blue accent beside a red primary fits the complementary scheme, not the monochromatic one (run-9)', () => {
  const palette = { primary: '#c8102e', accent: '#10c8aa', danger: '#b91c1c' };
  const fitting = listFittingSchemes(palette, ['accent']);
  assert.ok(fitting.includes(HarmonyScheme.Complementary));
  assert.ok(!fitting.includes(HarmonyScheme.Monochromatic));
});
