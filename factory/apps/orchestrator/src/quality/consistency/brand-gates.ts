// designer: the brand has a usable palette and fonts, its logo and favicon exist as SVG (or an
// icon) in the repository, every icon of its set says what it marks (run-3, case 46), every
// photo the product owner provided fills a page slot (fe-ui-patterns) with its sides named, every
// pair on every surface is readable (WCAG 2.2 AA) and every colour fits the palette's scheme or
// says why not (run-6: a pink outlined button on a grey glass card, an accent nobody used).
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { BRAND_PHOTO_USES, PHOTO_SIDES } from '../../../../../packages/contracts/src/index.ts';
import {
  COLOUR_EXCEPTION_REASONS,
  ColourRole,
  HARMONY_SCHEMES,
  PAGE_BACKGROUND,
  THEME_MODES,
  ThemeMode,
  ColourExceptionReason,
  checkDangerDistinction,
  checkHarmony,
  checkSurfaceContrast,
  listUnknownColours,
  suggestColour,
  type BrandHarmony,
  type BrandSurface,
} from '../../../../../packages/contracts/src/colour.ts';
import { describeUnsafeSvg } from '../../project/svg-safety.ts';
import type { AgentResult, Brand, BrandPhoto } from '../../runtime/provider.ts';
import { failProblems, judgeProblems, type GateVerdict } from '../gates/verdict.ts';

type BrandIcon = NonNullable<Brand['icons']>[number];
type ChangedFile = { readonly path: string };

const HEX = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;
const ASSET = /\.(svg|ico|png)$/i;
const SVG = '.svg';
const SVG_DOCUMENT = /<svg[\s>]/i;
/** A photo lies directly in the brand folder as a raster image. */
const PHOTO = /^frontend\/public\/brand\/[^/]+\.(webp|jpe?g|png)$/i;
const BRAND_DIR = ['frontend', 'public', 'brand'];
const BRAND_PREFIX = 'frontend/public/brand/';
const PRIMARY = 'primary';
/** The overlay colour over photos (DEF-UI-04): the owner may change it like any colour. */
const SCRIM = 'scrim';
/** The pages' background (DEF-UI-04): the owner may change it, so the page surface names it. */
const BACKGROUND = PAGE_BACKGROUND;
/** Where @primeicons/angular keeps one module per icon, when the frontend has it installed. */
const PRIME_ICONS = ['frontend', 'node_modules', '@primeicons', 'angular', 'fesm2022'];
const buildPrimeIconModule = (name: string): string => `primeicons-angular-${name}.mjs`;

/** A file the brand names in the product repository: it exists (or the run adds it) and an SVG is one. */
class BrandFiles {
  private readonly root: string | null;
  private readonly changed: readonly ChangedFile[];

  constructor(root: string | null, changed: readonly ChangedFile[]) {
    this.root = root;
    this.changed = changed;
  }

  /** `svgOnly`: the file must be an SVG document whatever its name (own icons). */
  checkFile(label: string, path: string, svgOnly = path.endsWith(SVG)): string[] {
    if (!this.root) return [];
    const file = join(this.root, path);
    if (!existsSync(file))
      return this.changed.some(change => change.path === path)
        ? []
        : [`${label}: ${path} does not exist`];
    if (!svgOnly) return [];
    const text = readFileSync(file, 'utf8');
    if (!SVG_DOCUMENT.test(text)) return [`${label}: ${path} is not an SVG document`];
    const unsafe = describeUnsafeSvg(path, text);
    return unsafe ? [`${label}: ${unsafe}`] : [];
  }

  /** Whether an icon of the stack's set exists; true when the set is not installed to check against. */
  hasPrimeIcon(name: string): boolean {
    if (!this.root) return true;
    const installed = join(this.root, ...PRIME_ICONS);
    return !existsSync(installed) || existsSync(join(installed, buildPrimeIconModule(name)));
  }
}

function checkPalette(brand: Brand): string[] {
  return [
    ...(brand.palette[PRIMARY] ? [] : ['palette: primary colour missing']),
    ...(brand.photos?.length && !brand.palette[SCRIM]
      ? [
          'palette: scrim missing — the overlay colour laid over the photos (brand-design → Palette)',
        ]
      : []),
    ...(brand.palette[BACKGROUND]
      ? []
      : [
          "palette: background missing — the pages' background the owner may change (brand-design → Palette)",
        ]),
    ...Object.entries(brand.palette)
      .filter(([, value]) => !HEX.test(value))
      .map(([name, value]) => `palette ${name}: ${value} is not a hex colour`),
    ...(brand.fonts.heading.trim() && brand.fonts.body.trim()
      ? []
      : ['fonts: heading and body are required']),
  ];
}

/** A surface names what lies on it and has at least its text colour. */
function checkSurfaceShape(surface: BrandSurface, index: number): string[] {
  const ref = `surface ${index + 1} (${surface.name || 'unnamed'})`;
  return [
    ...(surface.name.trim() ? [] : [`${ref}: name the surface (canvas, card, glass-on-photo…)`]),
    ...(THEME_MODES.includes(surface.theme)
      ? []
      : [`${ref}: theme is one of ${THEME_MODES.join(', ')}`]),
    ...(surface.colours[ColourRole.Text] ? [] : [`${ref}: give the colour of its text`]),
  ];
}

/**
 * A photo is not one tone: a pair on a surface over the photos (on scrim) keeps a margin above its
 * floor, so the lighter parts of a real photo still read (run-11, R-23: danger read 4.5:1 on the
 * scrim's reference tone and 4.25:1 on the photo). The mockups are measured on the photos too.
 */
const PHOTO_CONTRAST_MARGIN = 0.5;

function checkPhotoMargin(palette: Brand['palette'], surfaces: readonly BrandSurface[]): string[] {
  const overPhotos = surfaces.filter(surface => surface.background === SCRIM);
  const failing = new Set(
    checkSurfaceContrast(palette, overPhotos).map(finding => `${finding.surface}/${finding.role}`)
  );
  return checkSurfaceContrast(palette, overPhotos, PHOTO_CONTRAST_MARGIN)
    .filter(finding => !failing.has(`${finding.surface}/${finding.role}`))
    .map(
      finding =>
        `contrast: ${finding.role} ${finding.foreground} on ${finding.surface} (${finding.theme}, over the photos) is ${finding.ratio}:1, needs ${finding.required}:1 there: its floor + ${PHOTO_CONTRAST_MARGIN}, since a real photo is lighter in places than the scrim's tone`
    );
}

/** Every pair on every surface is readable; a failing pair says which palette colours to move. */
function checkSurfaces(brand: Brand): string[] {
  const surfaces = brand.surfaces ?? [];
  if (!surfaces.length)
    return [
      'surfaces: name every surface content lies on (page, card, dialog, glass over a photo, scrim) with the colour of each role there (brand-design → Surfaces)',
    ];
  const overPhotos = surfaces.some(surface => surface.background === SCRIM);
  const lightPages = surfaces.filter(surface => surface.theme === ThemeMode.Light);
  const onBackground = lightPages.some(surface => surface.background === BACKGROUND);
  return [
    ...surfaces.flatMap(checkSurfaceShape),
    ...(lightPages.length && !onBackground
      ? [
          'surfaces: the page of the light theme lies on background, the colour the owner may change',
        ]
      : []),
    ...(brand.photos?.length && !overPhotos
      ? ['surfaces: content laid over the photos needs a surface on scrim']
      : []),
    ...listUnknownColours(brand.palette, surfaces).map(
      reference => `surfaces: ${reference} is neither a palette name nor a hex colour`
    ),
    ...checkPhotoMargin(brand.palette, surfaces),
    ...checkSurfaceContrast(brand.palette, surfaces).map(finding => {
      const suggestions = finding.colours
        .map(name => [name, suggestColour(brand.palette, surfaces, brand.harmony, name)])
        .filter(([, suggested]) => suggested)
        .map(([name, suggested]) => `${name} → ${suggested}`);
      const fix = suggestions.length ? `; e.g. ${suggestions.join(' or ')}` : '';
      return `contrast: ${finding.role} ${finding.foreground} on ${finding.surface} (${finding.theme}, ${finding.background}) is ${finding.ratio}:1, needs ${finding.required}:1${fix}`;
    }),
  ];
}

function checkExceptions(brand: Brand, harmony: BrandHarmony): string[] {
  return (harmony.exceptions ?? []).flatMap(exception => [
    ...(brand.palette[exception.colour]
      ? []
      : [`harmony: exception ${exception.colour} is not a palette colour`]),
    ...(COLOUR_EXCEPTION_REASONS.includes(exception.reason)
      ? []
      : [
          `harmony: exception ${exception.colour} — reason is one of ${COLOUR_EXCEPTION_REASONS.join(', ')}`,
        ]),
    ...(exception.note.trim() ? [] : [`harmony: exception ${exception.colour} needs a note why`]),
  ]);
}

/** The palette follows one scheme from its primary; a colour that leaves it says why. */
function checkPaletteHarmony(brand: Brand): string[] {
  const harmony = brand.harmony;
  if (!harmony)
    return [
      `harmony: name the palette's scheme (${HARMONY_SCHEMES.join(', ')}) and every colour that leaves it on purpose (brand-design → Harmony)`,
    ];
  if (!HARMONY_SCHEMES.includes(harmony.scheme))
    return [`harmony: scheme is one of ${HARMONY_SCHEMES.join(', ')}`];
  return [
    ...checkExceptions(brand, harmony),
    ...checkHarmony(brand.palette, harmony).map(finding => {
      const suggested = suggestColour(brand.palette, brand.surfaces ?? [], harmony, finding.colour);
      const fix = suggested ? ` or change it (e.g. ${suggested})` : '';
      return `harmony: ${finding.colour} ${finding.value} is ${finding.hueOffset}° off the ${finding.scheme} scheme of primary; name it in harmony.exceptions with a reason (${COLOUR_EXCEPTION_REASONS.join(', ')})${fix}`;
    }),
  ];
}

/** Reasons that let an accent keep the danger's hue: the owner's own logo or her pick. */
const OWNER_REASONS: ReadonlySet<ColourExceptionReason> = new Set([
  ColourExceptionReason.OwnerLogo,
  ColourExceptionReason.OwnerPhoto,
]);

/** The accent is never the danger's hue (run-9: a red accent beside a red danger read as warnings). */
function checkDangerHue(brand: Brand): string[] {
  const owners = new Set(
    (brand.harmony?.exceptions ?? [])
      .filter(exception => OWNER_REASONS.has(exception.reason))
      .map(exception => exception.colour)
  );
  return checkDangerDistinction(brand.palette)
    .filter(finding => !owners.has(finding.colour))
    .map(
      finding =>
        `danger: ${finding.colour} ${finding.value} is ${finding.hueDistance}° from danger ${finding.danger} (needs ${finding.required}°), so it reads as a warning; give it another hue — with a red primary a scheme whose accent is not red (brand-design → Harmony)`
    );
}

function checkAsset(label: string, path: string, files: BrandFiles): string[] {
  return [
    ...(ASSET.test(path) ? [] : [`${label}: ${path} is not an svg, ico or png file`]),
    ...files.checkFile(label, path),
  ];
}

/** An icon says what it marks and is either an icon of the stack's set or an own SVG. */
function checkIcon(icon: BrandIcon, ref: string, files: BrandFiles): string[] {
  return [
    ...(Boolean(icon.primeIcon) === Boolean(icon.file)
      ? [`${ref}: name either a primeIcon or an own file, not both or none`]
      : []),
    ...(icon.primeIcon && !files.hasPrimeIcon(icon.primeIcon)
      ? [`${ref}: ${icon.primeIcon} is not an icon of @primeicons/angular`]
      : []),
    ...(icon.file ? files.checkFile(ref, icon.file, true) : []),
  ];
}

function checkIcons(icons: Brand['icons'], files: BrandFiles): string[] {
  if (!icons?.length)
    return [
      'icons: the brand has no icon set (what each icon marks, an icon of the set or an own SVG)',
    ];
  const uses = icons.map(icon => icon.use.trim().toLowerCase());
  return icons.flatMap((icon, index) => {
    const ref = `icon ${index + 1} (${icon.use})`;
    const repeated = uses.indexOf(uses[index] ?? '') !== index;
    return [...(repeated ? [`${ref}: the same use twice`] : []), ...checkIcon(icon, ref, files)];
  });
}

function checkPhoto(photo: BrandPhoto, ref: string, files: BrandFiles): string[] {
  return [
    ...(BRAND_PHOTO_USES.includes(photo.use)
      ? []
      : [`${ref}: use is one of ${BRAND_PHOTO_USES.join(', ')}`]),
    ...(PHOTO.test(photo.file)
      ? files.checkFile(ref, photo.file)
      : [`${ref}: ${photo.file} is not a webp, jpg or png file in frontend/public/brand/`]),
    ...(PHOTO_SIDES.includes(photo.focus) && PHOTO_SIDES.includes(photo.contentSide)
      ? []
      : [`${ref}: focus and contentSide are one of ${PHOTO_SIDES.join(', ')}`]),
    ...(photo.focus === photo.contentSide
      ? [`${ref}: content would cover the subject (focus and contentSide are both ${photo.focus})`]
      : []),
  ];
}

/**
 * A raster copy of the logo or the favicon (favicon.png, apple-touch-icon.png, logo-dark.png) is an
 * icon for browsers and devices, not a photo with a page slot (run-9: favicon.png sent D-01 back).
 */
const ICON_RASTER = /\/(?:favicon|apple-touch-icon|logo)[^/]*\.(?:png|jpe?g|webp)$/i;

/** Raster photos in the brand folder that the brand does not name: a provided photo nobody uses. */
function listUnusedPhotos(brand: Brand, root: string | null): string[] {
  if (!root) return [];
  const dir = join(root, ...BRAND_DIR);
  if (!existsSync(dir)) return [];
  const named = new Set([
    brand.logo,
    brand.favicon,
    ...(brand.photos ?? []).map(photo => photo.file),
  ]);
  return readdirSync(dir)
    .map(name => `${BRAND_PREFIX}${name}`)
    .filter(path => PHOTO.test(path) && !named.has(path) && !ICON_RASTER.test(path))
    .map(path => `photo ${path}: provided but fills no page slot (brand.photos)`);
}

function checkPhotos(brand: Brand, files: BrandFiles, root: string | null): string[] {
  const photos = brand.photos ?? [];
  const uses = photos.map(photo => photo.use);
  return [
    ...photos.flatMap((photo, index) => {
      const ref = `photo ${index + 1} (${photo.use})`;
      const repeated = uses.indexOf(photo.use) !== index;
      return [
        ...(repeated ? [`${ref}: the same slot twice`] : []),
        ...checkPhoto(photo, ref, files),
      ];
    }),
    ...listUnusedPhotos(brand, root),
  ];
}

export function checkBrandAssets(
  result: Pick<AgentResult, 'brand' | 'changedFiles' | 'review' | 'screenDesign' | 'brandVariants'>,
  root: string | null
): GateVerdict {
  const brand = result.brand;
  // A design review, a screen design or variants of one item is the designer's other work: no brand.
  if (!brand && (result.review || result.screenDesign || result.brandVariants))
    return judgeProblems([], () => 'not a brand result (design review, screen design or variants)');
  if (!brand) return failProblems(['the result has no brand']);
  const files = new BrandFiles(root, result.changedFiles);
  const problems = [
    ...checkPalette(brand),
    ...checkSurfaces(brand),
    ...checkPaletteHarmony(brand),
    ...checkDangerHue(brand),
    ...checkAsset('logo', brand.logo, files),
    ...checkAsset('favicon', brand.favicon, files),
    ...checkIcons(brand.icons, files),
    ...checkPhotos(brand, files, root),
  ];
  return judgeProblems(
    problems,
    () =>
      `palette of ${Object.keys(brand.palette).length} colour(s) in a ${brand.harmony?.scheme} scheme, ${brand.surfaces?.length ?? 0} readable surface(s), ${brand.fonts.heading} / ${brand.fonts.body}, logo ${brand.logo}, favicon ${brand.favicon}, ${brand.icons?.length ?? 0} icon(s), ${brand.photos?.length ?? 0} photo(s)`
  );
}
