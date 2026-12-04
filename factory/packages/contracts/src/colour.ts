// Colour rules of a brand, shared by the orchestrator (the designer's gates, the owner's changes)
// and the console (the approval card checks a colour as the owner picks it). WCAG 2.2 contrast in
// sRGB; harmony on the HSL colour wheel designers use; suggested colours move in OKLCH, whose
// lightness matches what the eye sees (Ottosson 2020).
// Self-contained on purpose: index.ts imports its types only, so both runtimes load it as is.

/** The theme a surface belongs to. */
export enum ThemeMode {
  Light = 'light',
  Dark = 'dark',
}
export const THEME_MODES: readonly ThemeMode[] = Object.values(ThemeMode);

/**
 * What a colour does on a surface; each role has its contrast floor against what it lies on. The names are the colour tokens of the product's theme
 * (`--color-text-secondary`, `--color-danger`…), so the brand, the gate, the card and the code
 * say the same (run-8 BUG-38); `icon`, `focus` and `outlined-action` have no token of their own.
 */
export enum ColourRole {
  Text = 'text',
  TextSecondary = 'text-secondary',
  Link = 'link',
  Danger = 'danger',
  Border = 'border',
  Icon = 'icon',
  Focus = 'focus',
  /** The filled main action (a primary button) against the surface. */
  Primary = 'primary',
  /** The label on the filled main action, against the action colour. */
  TextInverse = 'text-inverse',
  /** The label and edge of an outlined action, against the surface. */
  OutlinedAction = 'outlined-action',
}
export const COLOUR_ROLES: readonly ColourRole[] = Object.values(ColourRole);

/** The roles that are colour tokens of the theme: the page surface sets them beside the palette. */
export const THEME_COLOUR_ROLES: readonly ColourRole[] = [
  ColourRole.Text,
  ColourRole.TextSecondary,
  ColourRole.Link,
  ColourRole.Danger,
  ColourRole.Border,
  ColourRole.Primary,
  ColourRole.TextInverse,
];
/**
 * Every role a surface keeps in product.variables.yaml: the theme's tokens, and the colours its
 * `on-<surface>` utility gives PrimeNG — the focus ring and the outlined action's label and edge.
 * `icon` is not kept: the theme has no icon token, an icon is drawn in a text role's colour
 * (`text-text-secondary`, `text-primary`), which the surface already sets.
 */
export const SURFACE_COLOUR_ROLES: readonly ColourRole[] = [
  ...THEME_COLOUR_ROLES,
  ColourRole.Focus,
  ColourRole.OutlinedAction,
];
/** The pages' background (DEF-UI-04): the light surface that lies on it is the page. */
export const PAGE_BACKGROUND = 'background';

/** How the brand's colours relate to its primary on the colour wheel. */
export enum HarmonyScheme {
  Monochromatic = 'monochromatic',
  Analogous = 'analogous',
  Complementary = 'complementary',
  SplitComplementary = 'split-complementary',
  Triadic = 'triadic',
}
export const HARMONY_SCHEMES: readonly HarmonyScheme[] = Object.values(HarmonyScheme);

/** Why a colour may leave the scheme. */
export enum ColourExceptionReason {
  /** error, success, warning, info: their hue carries a meaning. */
  Semantic = 'semantic',
  OwnerLogo = 'owner-logo',
  OwnerPhoto = 'owner-photo',
  Contrast = 'contrast',
}
export const COLOUR_EXCEPTION_REASONS: readonly ColourExceptionReason[] =
  Object.values(ColourExceptionReason);

/**
 * A surface content lies on, in one theme: its background and the colour of each role on it.
 * Values are palette names or hex colours. A translucent surface (a glass card over a photo) is
 * given as it is seen over the photo's darkest tone; add one more surface for its lightest.
 */
export interface BrandSurface {
  readonly name: string;
  readonly theme: ThemeMode;
  readonly background: string;
  readonly colours: Readonly<Partial<Record<ColourRole, string>>>;
}

export interface ColourException {
  /** A palette name. */
  readonly colour: string;
  readonly reason: ColourExceptionReason;
  readonly note: string;
}

/** The scheme the palette follows and the colours that leave it on purpose. */
export interface BrandHarmony {
  readonly scheme: HarmonyScheme;
  readonly exceptions?: readonly ColourException[];
  readonly notes?: string;
}

/** A pair on a surface below its contrast floor. */
export interface ContrastFinding {
  readonly surface: string;
  readonly theme: ThemeMode;
  readonly role: ColourRole;
  readonly foreground: string;
  readonly background: string;
  /** Palette names behind the pair: the colours whose change could fix it. */
  readonly colours: readonly string[];
  readonly ratio: number;
  readonly required: number;
}

/** A colour that leaves the scheme without a stated reason. */
export interface HarmonyFinding {
  readonly colour: string;
  readonly value: string;
  /** Degrees on the HSL wheel between its hue and the nearest hue the scheme allows. */
  readonly hueOffset: number;
  readonly scheme: HarmonyScheme;
}

/** An accent too close to the danger colour: it reads as a warning (run-9). */
export interface DistinctionFinding {
  readonly colour: string;
  readonly value: string;
  readonly danger: string;
  /** Degrees on the HSL wheel between the two hues. */
  readonly hueDistance: number;
  readonly required: number;
}

/** WCAG 2.2: 1.4.3 for text, 1.4.11 for borders, icons, focus rings and controls. */
export const TEXT_CONTRAST = 4.5;
export const NON_TEXT_CONTRAST = 3;
const REQUIRED_CONTRAST: Readonly<Record<ColourRole, number>> = {
  [ColourRole.Text]: TEXT_CONTRAST,
  [ColourRole.TextSecondary]: TEXT_CONTRAST,
  [ColourRole.Link]: TEXT_CONTRAST,
  [ColourRole.Danger]: TEXT_CONTRAST,
  [ColourRole.TextInverse]: TEXT_CONTRAST,
  [ColourRole.OutlinedAction]: TEXT_CONTRAST,
  [ColourRole.Border]: NON_TEXT_CONTRAST,
  [ColourRole.Icon]: NON_TEXT_CONTRAST,
  [ColourRole.Focus]: NON_TEXT_CONTRAST,
  [ColourRole.Primary]: NON_TEXT_CONTRAST,
};

/** The contrast a role needs against what it lies on (WCAG 2.2 AA). */
export const readRequiredContrast = (role: ColourRole): number => REQUIRED_CONTRAST[role];

/** Palette names whose hue is a meaning, not a brand choice. */
const SEMANTIC_NAMES = /^(error|danger|success|warning|info)\b/i;
/** Below this OKLCH chroma a colour is a neutral grey: it fits every scheme. */
const NEUTRAL_CHROMA = 0.04;
/** Hues each scheme allows, as offsets from the primary's hue, and how far a colour may stray. */
const SCHEME_HUES: Readonly<Record<HarmonyScheme, readonly number[]>> = {
  [HarmonyScheme.Monochromatic]: [0],
  [HarmonyScheme.Analogous]: [-30, 0, 30],
  [HarmonyScheme.Complementary]: [0, 180],
  [HarmonyScheme.SplitComplementary]: [0, 150, 210],
  [HarmonyScheme.Triadic]: [0, 120, 240],
};
const HUE_TOLERANCE = 30;
/** The palette name the scheme starts from (brand-design → Palette). */
const PRIMARY = 'primary';
const FULL_TURN = 360;
const HALF_TURN = 180;
/** The HSL wheel in six sectors of 60°. */
const SECTORS = 6;
const SECTOR_DEGREES = 60;

const HEX_COLOUR = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;
const SHORT_HEX_LENGTH = 4;
const CHANNEL_MAX = 255;
const HEX_RADIX = 16;
/** sRGB transfer function (IEC 61966-2-1). */
const SRGB_LINEAR_LIMIT = 0.04045;
const SRGB_ENCODED_LIMIT = 0.0031308;
const SRGB_SLOPE = 12.92;
const SRGB_OFFSET = 0.055;
const SRGB_GAMMA = 2.4;
const LUMINANCE_WEIGHTS = { red: 0.2126, green: 0.7152, blue: 0.0722 } as const;
const CONTRAST_FLARE = 0.05;
const RATIO_PRECISION = 100;
/** How a suggestion moves: one lightness step and the most steps it tries. */
const LIGHTNESS_STEP = 0.01;
const MAX_LIGHTNESS_STEPS = 100;
const CHROMA_STEP = 0.005;

interface LinearRgb {
  readonly red: number;
  readonly green: number;
  readonly blue: number;
}

export interface Oklch {
  readonly lightness: number;
  readonly chroma: number;
  readonly hue: number;
}

export const isHexColour = (value: string): boolean => HEX_COLOUR.test(value.trim());

/** #abc → #aabbcc, lower case. */
export function expandHexColour(value: string): string {
  const hex = value.trim().toLowerCase();
  if (hex.length !== SHORT_HEX_LENGTH) return hex;
  return `#${[...hex.slice(1)].map(digit => digit + digit).join('')}`;
}

const decodeChannel = (encoded: number): number =>
  encoded <= SRGB_LINEAR_LIMIT
    ? encoded / SRGB_SLOPE
    : ((encoded + SRGB_OFFSET) / (1 + SRGB_OFFSET)) ** SRGB_GAMMA;

const encodeChannel = (linear: number): number =>
  linear <= SRGB_ENCODED_LIMIT
    ? linear * SRGB_SLOPE
    : (1 + SRGB_OFFSET) * linear ** (1 / SRGB_GAMMA) - SRGB_OFFSET;

function readLinearRgb(hex: string): LinearRgb {
  const full = expandHexColour(hex);
  const readChannel = (start: number): number =>
    decodeChannel(Number.parseInt(full.slice(start, start + 2), HEX_RADIX) / CHANNEL_MAX);
  return { red: readChannel(1), green: readChannel(3), blue: readChannel(5) };
}

const isInGamut = (rgb: LinearRgb): boolean =>
  [rgb.red, rgb.green, rgb.blue].every(channel => channel >= 0 && channel <= 1);

function formatHex(rgb: LinearRgb): string {
  const formatChannel = (linear: number): string =>
    Math.round(Math.min(1, Math.max(0, encodeChannel(linear))) * CHANNEL_MAX)
      .toString(HEX_RADIX)
      .padStart(2, '0');
  return `#${formatChannel(rgb.red)}${formatChannel(rgb.green)}${formatChannel(rgb.blue)}`;
}

/** Relative luminance (WCAG 2.2). */
export function measureLuminance(hex: string): number {
  const rgb = readLinearRgb(hex);
  return (
    LUMINANCE_WEIGHTS.red * rgb.red +
    LUMINANCE_WEIGHTS.green * rgb.green +
    LUMINANCE_WEIGHTS.blue * rgb.blue
  );
}

/** Contrast ratio of two colours, 1–21, rounded down to two decimals so 4.499 never passes as 4.5. */
export function measureContrast(foreground: string, background: string): number {
  const [lighter, darker] = [measureLuminance(foreground), measureLuminance(background)].sort(
    (first, second) => second - first
  );
  const ratio = ((lighter ?? 0) + CONTRAST_FLARE) / ((darker ?? 0) + CONTRAST_FLARE);
  return Math.floor(ratio * RATIO_PRECISION) / RATIO_PRECISION;
}

/** Linear sRGB → OKLCH (Ottosson's OKLab matrices). */
export function toOklch(hex: string): Oklch {
  const { red, green, blue } = readLinearRgb(hex);
  const long = Math.cbrt(0.4122214708 * red + 0.5363325363 * green + 0.0514459929 * blue);
  const medium = Math.cbrt(0.2119034982 * red + 0.6806995451 * green + 0.1073969566 * blue);
  const short = Math.cbrt(0.0883024619 * red + 0.2817188376 * green + 0.6299787005 * blue);
  const lightness = 0.2104542553 * long + 0.793617785 * medium - 0.0040720468 * short;
  const greenRed = 1.9779984951 * long - 2.428592205 * medium + 0.4505937099 * short;
  const blueYellow = 0.0259040371 * long + 0.7827717662 * medium - 0.808675766 * short;
  const hue = (Math.atan2(blueYellow, greenRed) * HALF_TURN) / Math.PI;
  return {
    lightness,
    chroma: Math.hypot(greenRed, blueYellow),
    hue: (hue + FULL_TURN) % FULL_TURN,
  };
}

function fromOklchToLinear(colour: Oklch): LinearRgb {
  const radians = (colour.hue * Math.PI) / HALF_TURN;
  const greenRed = colour.chroma * Math.cos(radians);
  const blueYellow = colour.chroma * Math.sin(radians);
  const long = (colour.lightness + 0.3963377774 * greenRed + 0.2158037573 * blueYellow) ** 3;
  const medium = (colour.lightness - 0.1055613458 * greenRed - 0.0638541728 * blueYellow) ** 3;
  const short = (colour.lightness - 0.0894841775 * greenRed - 1.291485548 * blueYellow) ** 3;
  return {
    red: 4.0767416621 * long - 3.3077115913 * medium + 0.2309699292 * short,
    green: -1.2684380046 * long + 2.6097574011 * medium - 0.3413193965 * short,
    blue: -0.0041960863 * long - 0.7034186147 * medium + 1.707614701 * short,
  };
}

/** OKLCH → hex; a colour outside sRGB keeps its lightness and hue and loses chroma until it fits. */
export function fromOklch(colour: Oklch): string {
  let chroma = colour.chroma;
  let linear = fromOklchToLinear(colour);
  while (!isInGamut(linear) && chroma > 0) {
    chroma = Math.max(0, chroma - CHROMA_STEP);
    linear = fromOklchToLinear({ ...colour, chroma });
  }
  return formatHex(linear);
}

/** Degrees between two hues, 0–180. */
export function measureHueDistance(first: number, second: number): number {
  const distance = Math.abs(first - second) % FULL_TURN;
  return distance > HALF_TURN ? FULL_TURN - distance : distance;
}

/** The hue of a colour on the HSL wheel, 0–360 (0 for a grey). */
export function measureWheelHue(hex: string): number {
  const full = expandHexColour(hex);
  const [red, green, blue] = [1, 3, 5].map(
    start => Number.parseInt(full.slice(start, start + 2), HEX_RADIX) / CHANNEL_MAX
  ) as [number, number, number];
  const highest = Math.max(red, green, blue);
  const spread = highest - Math.min(red, green, blue);
  if (!spread) return 0;
  const sector =
    highest === red
      ? ((green - blue) / spread + SECTORS) % SECTORS
      : highest === green
        ? (blue - red) / spread + 2
        : (red - green) / spread + 4;
  return sector * SECTOR_DEGREES;
}

/** The same colour turned to another hue of the HSL wheel, its saturation and lightness kept. */
export function rotateWheelHue(hex: string, hue: number): string {
  const full = expandHexColour(hex);
  const [red, green, blue] = [1, 3, 5].map(
    start => Number.parseInt(full.slice(start, start + 2), HEX_RADIX) / CHANNEL_MAX
  ) as [number, number, number];
  const highest = Math.max(red, green, blue);
  const lowest = Math.min(red, green, blue);
  const lightness = (highest + lowest) / 2;
  const chroma = highest - lowest;
  const sector = (((hue % FULL_TURN) + FULL_TURN) % FULL_TURN) / SECTOR_DEGREES;
  const second = chroma * (1 - Math.abs((sector % 2) - 1));
  const shades: readonly (readonly [number, number, number])[] = [
    [chroma, second, 0],
    [second, chroma, 0],
    [0, chroma, second],
    [0, second, chroma],
    [second, 0, chroma],
    [chroma, 0, second],
  ];
  const [first, middle, last] = shades[Math.floor(sector) % SECTORS] ?? [0, 0, 0];
  const base = lightness - chroma / 2;
  const toHex = (channel: number): string =>
    Math.round((channel + base) * CHANNEL_MAX)
      .toString(HEX_RADIX)
      .padStart(2, '0');
  return `#${toHex(first)}${toHex(middle)}${toHex(last)}`;
}

/**
 * The hover of a filled colour: the same hue and chroma, one lightness step darker in OKLCH, or
 * lighter when darker would fall below the darkest step and the change would not be seen.
 */
export function shiftForHover(hex: string, step: number, darkestLightness: number): string {
  const colour = toOklch(hex);
  const darker = colour.lightness - step;
  return fromOklch({
    ...colour,
    lightness: darker >= darkestLightness ? darker : colour.lightness + step,
  });
}

/**
 * The nearest shade of a colour that reads on a background: the same hue and chroma, its OKLCH
 * lightness moved step by step away from the background's. Null when no lightness reaches `required`.
 */
export function findReadableShade(
  colour: string,
  background: string,
  required: number
): string | null {
  if (measureContrast(colour, background) >= required) return expandHexColour(colour);
  const start = toOklch(colour);
  const direction = toOklch(background).lightness > start.lightness ? -1 : 1;
  const shades = Array.from({ length: MAX_LIGHTNESS_STEPS }, (_, step) =>
    fromOklch({
      ...start,
      lightness: Math.min(
        1,
        Math.max(0, start.lightness + direction * (step + 1) * LIGHTNESS_STEP)
      ),
    })
  );
  return shades.find(shade => measureContrast(shade, background) >= required) ?? null;
}

/** `share` of the way from one colour to another, in linear sRGB (CSS `color-mix`). */
export function mixColours(from: string, to: string, share: number): string {
  const [start, end] = [readLinearRgb(from), readLinearRgb(to)];
  const blend = (first: number, second: number): number => first + (second - first) * share;
  return formatHex({
    red: blend(start.red, end.red),
    green: blend(start.green, end.green),
    blue: blend(start.blue, end.blue),
  });
}

/** A palette name or a hex colour → hex; null when it is neither. */
export function resolveColour(
  palette: Readonly<Record<string, string>>,
  reference: string
): string | null {
  const named = palette[reference];
  if (named && isHexColour(named)) return expandHexColour(named);
  return isHexColour(reference) ? expandHexColour(reference) : null;
}

/**
 * The colours the page surface gives the theme's tokens, as hex (run-8 BUG-38): the generated
 * theme block sets them, so `text-text-secondary` on a page is the brand's, not the skeleton's.
 * The page is the light surface on `background`; a role it does not name keeps the skeleton's.
 */
export function readThemeColours(
  palette: Readonly<Record<string, string>>,
  surfaces: readonly BrandSurface[]
): Record<string, string> {
  const page = surfaces.find(
    surface => surface.theme === ThemeMode.Light && surface.background === PAGE_BACKGROUND
  );
  if (!page) return {};
  return Object.fromEntries(
    SURFACE_COLOUR_ROLES.flatMap(role => {
      const reference = page.colours[role];
      const hex = reference ? resolveColour(palette, reference) : null;
      return hex ? [[role, hex]] : [];
    })
  );
}

/**
 * Every other light surface of the brand — a card, the header, the footer, the scrim, a glass card
 * over a photo — as hex: its background and the colour of each of its roles. With the page's
 * colours (readThemeColours) they are the brand's colours in one home, product.variables.yaml.
 */
export function readSurfaceColours(
  palette: Readonly<Record<string, string>>,
  surfaces: readonly BrandSurface[]
): Record<string, Record<string, string>> {
  const others = surfaces.filter(
    surface => surface.theme === ThemeMode.Light && surface.background !== PAGE_BACKGROUND
  );
  return Object.fromEntries(
    others.map(surface => [surface.name, resolveSurface(palette, surface)])
  );
}

/** One surface's background and roles as hex; a reference the palette lacks is left out. */
function resolveSurface(
  palette: Readonly<Record<string, string>>,
  surface: BrandSurface
): Record<string, string> {
  const references: [string, string | undefined][] = [
    ['background', surface.background],
    ...SURFACE_COLOUR_ROLES.map((role): [string, string | undefined] => [
      role,
      surface.colours[role],
    ]),
  ];
  return Object.fromEntries(
    references.flatMap(([key, reference]) => {
      const hex = reference ? resolveColour(palette, reference) : null;
      return hex ? [[key, hex]] : [];
    })
  );
}

const namePalette = (palette: Readonly<Record<string, string>>, reference: string): string[] =>
  palette[reference] ? [reference] : [];

/** What a role is measured against: the filled action for its label, the surface for the rest. */
function findBackdrop(surface: BrandSurface, role: ColourRole): string {
  return role === ColourRole.TextInverse
    ? (surface.colours[ColourRole.Primary] ?? surface.background)
    : surface.background;
}

/**
 * Every pair of every surface below its floor (WCAG 2.2 AA), raised by `margin` (a surface over a
 * photo keeps one: the photo is lighter in places than its reference tone). Unknown references are skipped.
 */
export function checkSurfaceContrast(
  palette: Readonly<Record<string, string>>,
  surfaces: readonly BrandSurface[],
  margin = 0
): ContrastFinding[] {
  return surfaces.flatMap(surface =>
    COLOUR_ROLES.flatMap(role => {
      const reference = surface.colours[role];
      if (!reference) return [];
      const backdropReference = findBackdrop(surface, role);
      const foreground = resolveColour(palette, reference);
      const background = resolveColour(palette, backdropReference);
      if (!foreground || !background) return [];
      const ratio = measureContrast(foreground, background);
      const required = REQUIRED_CONTRAST[role] + margin;
      if (ratio >= required) return [];
      return [
        {
          surface: surface.name,
          theme: surface.theme,
          role,
          foreground,
          background,
          colours: [...namePalette(palette, reference), ...namePalette(palette, backdropReference)],
          ratio,
          required,
        },
      ];
    })
  );
}

/** References on surfaces that are neither a palette name nor a hex colour. */
export function listUnknownColours(
  palette: Readonly<Record<string, string>>,
  surfaces: readonly BrandSurface[]
): string[] {
  const references = surfaces.flatMap(surface => [
    surface.background,
    ...Object.values(surface.colours).filter((value): value is string => Boolean(value)),
  ]);
  return [...new Set(references.filter(reference => !resolveColour(palette, reference)))];
}

export const isSemanticColour = (name: string): boolean => SEMANTIC_NAMES.test(name);

/** Degrees from a hue to the nearest hue the scheme allows around the primary's. */
export function measureSchemeOffset(
  scheme: HarmonyScheme,
  primaryHue: number,
  hue: number
): number {
  return Math.min(
    ...SCHEME_HUES[scheme].map(offset => measureHueDistance(hue, primaryHue + offset))
  );
}

/**
 * Chromatic colours outside the scheme that no exception explains. Neutrals fit every scheme;
 * semantic colours keep their meaning; the primary is the scheme's origin.
 */
export function checkHarmony(
  palette: Readonly<Record<string, string>>,
  harmony: BrandHarmony
): HarmonyFinding[] {
  const primary = resolveColour(palette, PRIMARY);
  if (!primary) return [];
  const primaryHue = measureWheelHue(primary);
  const excused = new Set((harmony.exceptions ?? []).map(exception => exception.colour));
  return Object.entries(palette).flatMap(([name, value]) => {
    if (name === PRIMARY || excused.has(name) || isSemanticColour(name)) return [];
    if (!isHexColour(value)) return [];
    if (toOklch(value).chroma < NEUTRAL_CHROMA) return [];
    const hueOffset = measureSchemeOffset(harmony.scheme, primaryHue, measureWheelHue(value));
    if (hueOffset <= HUE_TOLERANCE) return [];
    return [
      {
        colour: name,
        value: expandHexColour(value),
        hueOffset: Math.round(hueOffset),
        scheme: harmony.scheme,
      },
    ];
  });
}

/** The pairs a colour takes part in, after it is changed to a value. */
function findPairsOf(
  palette: Readonly<Record<string, string>>,
  surfaces: readonly BrandSurface[],
  name: string,
  value: string
): ContrastFinding[] {
  return checkSurfaceContrast({ ...palette, [name]: value }, surfaces).filter(finding =>
    finding.colours.includes(name)
  );
}

/**
 * The colour nearest to a chosen one that keeps every pair it takes part in readable: the same hue
 * (moved into the scheme when it strays), the lightness moved step by step away from what it
 * failed against. Null when no lightness of that hue passes.
 */
export function suggestColour(
  palette: Readonly<Record<string, string>>,
  surfaces: readonly BrandSurface[],
  harmony: BrandHarmony | undefined,
  name: string
): string | null {
  const chosen = resolveColour(palette, name);
  if (!chosen) return null;
  const start = toOklch(alignHue(palette, harmony, name, chosen));
  const candidates = Array.from({ length: MAX_LIGHTNESS_STEPS }, (_, step) => step + 1).flatMap(
    step => [
      { ...start, lightness: Math.max(0, start.lightness - step * LIGHTNESS_STEP) },
      { ...start, lightness: Math.min(1, start.lightness + step * LIGHTNESS_STEP) },
    ]
  );
  const startHex = fromOklch(start);
  const passes = (hex: string): boolean => !findPairsOf(palette, surfaces, name, hex).length;
  if (startHex !== chosen && passes(startHex)) return startHex;
  return candidates.map(fromOklch).find(passes) ?? null;
}

/** A chromatic colour that strays from the scheme is turned to the nearest hue the scheme allows. */
function alignHue(
  palette: Readonly<Record<string, string>>,
  harmony: BrandHarmony | undefined,
  name: string,
  colour: string
): string {
  const primary = resolveColour(palette, PRIMARY);
  if (!harmony || !primary || name === PRIMARY || isSemanticColour(name)) return colour;
  if (toOklch(colour).chroma < NEUTRAL_CHROMA) return colour;
  const primaryHue = measureWheelHue(primary);
  const hue = measureWheelHue(colour);
  const allowed = SCHEME_HUES[harmony.scheme].map(offset => primaryHue + offset);
  const nearest = allowed.reduce((best, candidate) =>
    measureHueDistance(hue, candidate) < measureHueDistance(hue, best) ? candidate : best
  );
  return measureHueDistance(hue, nearest) <= HUE_TOLERANCE
    ? colour
    : rotateWheelHue(colour, nearest);
}

/** The palette names that must not share the danger colour's hue (run-9: a red accent read as a warning). */
const DISTINCT_FROM_DANGER = ['accent'] as const;
const DANGER = 'danger';
/** Hues closer than this read as the same colour family. */
export const DANGER_HUE_DISTANCE = 30;

/** An accent of the danger's hue: the owner sees every accent as a warning. Greys are never flagged. */
export function checkDangerDistinction(
  palette: Readonly<Record<string, string>>
): DistinctionFinding[] {
  const danger = resolveColour(palette, DANGER);
  if (!danger || toOklch(danger).chroma < NEUTRAL_CHROMA) return [];
  return DISTINCT_FROM_DANGER.flatMap(name => {
    const value = resolveColour(palette, name);
    if (!value || toOklch(value).chroma < NEUTRAL_CHROMA) return [];
    const hueDistance = Math.round(
      measureHueDistance(measureWheelHue(value), measureWheelHue(danger))
    );
    if (hueDistance >= DANGER_HUE_DISTANCE) return [];
    return [{ colour: name, value, danger, hueDistance, required: DANGER_HUE_DISTANCE }];
  });
}

/** The schemes in which every named colour of the palette fits, the primary staying where it is. */
export function listFittingSchemes(
  palette: Readonly<Record<string, string>>,
  names: readonly string[]
): HarmonyScheme[] {
  return HARMONY_SCHEMES.filter(scheme =>
    checkHarmony(palette, { scheme }).every(finding => !names.includes(finding.colour))
  );
}
