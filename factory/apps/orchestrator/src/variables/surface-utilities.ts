// The brand's surfaces as utilities of the theme (DEF-DS-05): for every surface content lies on,
// `on-<surface>` sets the colour tokens of its roles to the colours the designer measured there
// (product.variables.yaml → brand.surfaces), so a template names the surface, never a colour, and
// no agent writes a surface's colours by hand (run-12 F-01: `on-canvas`, `on-glass`, `on-scrim`… and
// `--color-canvas: #ffffff` written outside the generated block).
//
// Naming rule: the utility is `on-` + the surface's name without the tone of the photo it was
// measured over (`-on-photo-dark`, `-on-photo-light`, `-dark`, `-light`). The designer gives a
// translucent surface over a photo twice — over the photo's darkest and its lightest tone
// (`glass-on-photo-dark`, `glass-on-photo-light`) — and both are the one `on-glass` of the templates:
// per role it takes the colour that reads best on all of them. A surface keeps its background as the
// token `--color-<name>` (`bg-<name>`), unless the palette has a colour of that name or its variants
// differ (translucent: its fill is the skeleton's `glass-card`); the scrim lies on the palette's
// `scrim`. A role a surface does not name reads on that surface (surface-roles.ts); every surface of
// the stack the brand does not name lies on the page and takes the page's colours (`brand.colors`).
// A dialog and a drawer lie on `canvas`, like a card: one surface for both.
import {
  ColourRole,
  measureContrast,
  THEME_COLOUR_ROLES,
} from '../../../../packages/contracts/src/colour.ts';
import { printDeclaration } from './css-printer.ts';
import { BACKGROUND, completeSurface, findBackdrop, type SurfaceColours } from './surface-roles.ts';

export type { SurfaceColours };

/** The surfaces the stack's templates lay content on: each has its utility, named by the brand or not. */
export enum StackSurface {
  Page = 'page',
  Header = 'header',
  Footer = 'footer',
  Canvas = 'canvas',
  Glass = 'glass',
  Scrim = 'scrim',
}

/**
 * Surfaces whose background is another token: the page lies on `--color-background`, the scrim on the
 * palette's `--color-scrim`, and glass is translucent, filled by the skeleton's `glass-card`.
 */
const WITHOUT_BACKGROUND_TOKEN: ReadonlySet<string> = new Set([
  StackSurface.Page,
  StackSurface.Scrim,
  StackSurface.Glass,
]);
const PHOTO_TONE = /(?:-on-photo)?(?:-(?:dark|light))?$/;
const PAGE_BACKGROUND_TOKEN = 'var(--color-background)';
const PAGE_HOVER = 'primary-hover';
const HEX_COLOUR = /^#(?:[0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
const TOKEN_NAME = /^[a-z][a-z0-9-]*$/;
/** The fills of an outlined action on hover and pressed: the preset's primary 50 and 100 steps (app-preset.ts). */
const OUTLINED_HOVER_PERCENT = 8;
const OUTLINED_ACTIVE_PERCENT = 16;
/** The filled action pressed: the preset's primary 700 step, its hover mixed toward black (app-preset.ts). */
const PRESSED_HOVER_PERCENT = 80;
/**
 * PrimeNG resolves its `--p-*` variables once, at the root: a surface that changes its colours sets
 * again the ones its buttons read — every focus ring, the filled and the outlined action.
 */
const FOCUS_RING_VARIABLES = [
  '--p-focus-ring-color',
  '--p-button-primary-focus-ring-color',
  '--p-button-secondary-focus-ring-color',
  '--p-button-danger-focus-ring-color',
];
const FILLED_PREFIX = '--p-button-primary';
const OUTLINED_PREFIX = '--p-button-outlined-primary';

/** How a filled colour changes on hover (designSystem.hover). */
export type HoverShift = (colour: string) => string;

/** `glass-on-photo-dark` → `glass`: the surface's utility name, without the photo's tone. */
export const toSurfaceName = (surface: string): string =>
  surface.replace(PHOTO_TONE, '') || surface;

const isColour = (value: unknown): value is string =>
  typeof value === 'string' && HEX_COLOUR.test(value);

const isRecord = (value: unknown): value is Readonly<Record<string, unknown>> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** Only token names with hex colours, in lower case (as Prettier writes them). */
function keepColours(colours: Readonly<Record<string, unknown>>): SurfaceColours {
  return Object.fromEntries(
    Object.entries(colours)
      .filter(([key, value]) => TOKEN_NAME.test(key) && isColour(value))
      .map(([key, value]) => [key, String(value).toLowerCase()])
  );
}

/** The lowest contrast a colour of a role has on the variants of one surface. */
function measureWorstContrast(colour: string, role: string, variants: readonly SurfaceColours[]) {
  const ratios = variants.flatMap(variant => {
    const backdrop = findBackdrop(variant, role);
    return backdrop ? [measureContrast(colour, backdrop)] : [];
  });
  return ratios.length ? Math.min(...ratios) : 0;
}

/** Of the variants' colours for a role, the one that reads best on all of them (the first on a tie). */
function pickForAllVariants(role: string, variants: readonly SurfaceColours[]): string | undefined {
  const candidates = [...new Set(variants.flatMap(variant => variant[role] ?? []))];
  return candidates.reduce<string | undefined>((best, colour) => {
    if (best === undefined) return colour;
    const better =
      measureWorstContrast(colour, role, variants) > measureWorstContrast(best, role, variants);
    return better ? colour : best;
  }, undefined);
}

/** One surface from its variants: their shared background (none when they differ), the best role colours. */
export function mergeVariants(variants: readonly SurfaceColours[]): SurfaceColours {
  const backgrounds = new Set(variants.map(variant => variant[BACKGROUND]));
  const [background] = backgrounds;
  const roles = [...new Set(variants.flatMap(Object.keys))].filter(key => key !== BACKGROUND);
  return {
    ...(backgrounds.size === 1 && background ? { [BACKGROUND]: background } : {}),
    ...Object.fromEntries(
      roles.flatMap(role => {
        const colour = pickForAllVariants(role, variants);
        return colour ? [[role, colour]] : [];
      })
    ),
  };
}

/** What a surface lies on when it names no background: the scrim on the palette's scrim, the rest on the page. */
const findDefaultBackground = (name: string, page: SurfaceColours): string | undefined =>
  (name === StackSurface.Scrim ? page[StackSurface.Scrim] : undefined) ?? page[BACKGROUND];

/** The brand's surfaces by utility name: each variant completed on its own background, then merged. */
export function groupSurfaces(
  surfaces: Readonly<Record<string, unknown>>,
  page: SurfaceColours = {}
): Map<string, SurfaceColours> {
  const variants = new Map<string, SurfaceColours[]>();
  for (const [name, colours] of Object.entries(surfaces)) {
    const surface = toSurfaceName(name);
    if (!TOKEN_NAME.test(surface) || !isRecord(colours)) continue;
    const complete = completeSurface(
      keepColours(colours),
      page,
      findDefaultBackground(surface, page)
    );
    variants.set(surface, [...(variants.get(surface) ?? []), complete]);
  }
  return new Map([...variants].map(([name, group]) => [name, mergeVariants(group)]));
}

/**
 * The brand's surfaces over the Factory's defaults: a surface the brand names replaces every default
 * of the same utility whole (its `scrim-on-photo-dark` the default `scrim`), so no default colour
 * enters the variants the designer measured.
 */
export function overlaySurfaces<Value>(
  defaults: Readonly<Record<string, Value>>,
  own: Readonly<Record<string, Value>>
): Record<string, Value> {
  const named = new Set(Object.keys(own).map(toSurfaceName));
  const kept = Object.entries(defaults).filter(([name]) => !named.has(toSurfaceName(name)));
  return { ...Object.fromEntries(kept), ...own };
}

/** Every surface with a utility: the stack's first, then the brand's own, by name. */
function listSurfaceNames(named: ReadonlyMap<string, SurfaceColours>): string[] {
  const stack: string[] = Object.values(StackSurface);
  return [...stack, ...[...named.keys()].filter(name => !stack.includes(name)).sort()];
}

/** One surface's role tokens. */
function listRoleDeclarations(colours: SurfaceColours): string[] {
  return THEME_COLOUR_ROLES.flatMap(role => {
    const colour = colours[role];
    return colour ? [`  --color-${role}: ${colour};`] : [];
  });
}

/** The PrimeNG variables a surface sets again: focus rings, its filled and its outlined action. */
function listPrimeDeclarations(colours: SurfaceColours): string[] {
  const outlined = colours[ColourRole.OutlinedAction];
  const pressed = `color-mix(in oklab, var(--color-primary-hover) ${PRESSED_HOVER_PERCENT}%, black)`;
  return [
    ...FOCUS_RING_VARIABLES.map(variable => `  ${variable}: var(--color-focus);`),
    ...(colours[ColourRole.Primary]
      ? [
          `  ${FILLED_PREFIX}-background: var(--color-primary);`,
          `  ${FILLED_PREFIX}-hover-background: var(--color-primary-hover);`,
          `  ${FILLED_PREFIX}-active-background: ${pressed};`,
          `  ${FILLED_PREFIX}-border-color: var(--color-primary);`,
          `  ${FILLED_PREFIX}-hover-border-color: var(--color-primary-hover);`,
          `  ${FILLED_PREFIX}-active-border-color: ${pressed};`,
          `  ${FILLED_PREFIX}-color: var(--color-text-inverse);`,
          `  ${FILLED_PREFIX}-hover-color: var(--color-text-inverse);`,
          `  ${FILLED_PREFIX}-active-color: var(--color-text-inverse);`,
        ]
      : []),
    ...(outlined
      ? [
          `  ${OUTLINED_PREFIX}-border-color: ${outlined};`,
          `  ${OUTLINED_PREFIX}-color: ${outlined};`,
          `  ${OUTLINED_PREFIX}-hover-background: color-mix(in oklab, ${outlined} ${OUTLINED_HOVER_PERCENT}%, transparent);`,
          `  ${OUTLINED_PREFIX}-active-background: color-mix(in oklab, ${outlined} ${OUTLINED_ACTIVE_PERCENT}%, transparent);`,
        ]
      : []),
  ];
}

/** The brand's colours as the surfaces read them: the page's (`brand.colors`) and every surface's. */
export interface BrandSurfaces {
  /** The page's colours as `brand.colors` names them. */
  readonly page: SurfaceColours;
  /** The page as a surface: every role, for the surfaces of the stack the brand does not name. */
  readonly pageSurface: SurfaceColours;
  readonly named: ReadonlyMap<string, SurfaceColours>;
  /** The hover of a surface's filled action: the page's own hover for the page's colour. */
  readonly hoverOf: (primary: string) => string | undefined;
}

/** How the page's colours are read: the hover of a filled colour and the Factory's own page. */
export interface PageOptions {
  readonly hover?: HoverShift;
  /**
   * The Factory's page colours (global.yaml → brand.colors), under the brand's own: a role the brand
   * does not name keeps its default only where it reads on the brand's page, else it is derived from
   * the brand's colours like any surface's (final audit: a dark page kept the skeleton's grey, blue
   * and red at 2.7:1). None: the colours given are the whole page.
   */
  readonly defaults?: Readonly<Record<string, unknown>>;
}

/** The page's roles completed over the merged colours: only the roles the theme already names. */
function overlayRoles(merged: SurfaceColours, completed: SurfaceColours): SurfaceColours {
  const roles = Object.keys(merged).flatMap((key): [string, string][] => {
    const colour = completed[key];
    return colour ? [[key, colour]] : [];
  });
  return { ...merged, ...Object.fromEntries(roles) };
}

/** `colors`: the brand's own page colours (`brand.colors` of the product), over `defaults`. */
export function readBrandSurfaces(
  colors: Readonly<Record<string, unknown>>,
  surfaces: Readonly<Record<string, unknown>>,
  { hover, defaults }: PageOptions = {}
): BrandSurfaces {
  const own = keepColours(colors);
  const factory = defaults ? keepColours(defaults) : own;
  const pageSurface = completeSurface(own, factory, own[BACKGROUND] ?? factory[BACKGROUND]);
  const page = overlayRoles({ ...factory, ...own }, pageSurface);
  const pageHover = page[PAGE_HOVER];
  const hoverOf = (primary: string): string | undefined =>
    primary === page[ColourRole.Primary] && pageHover ? pageHover : hover?.(primary);
  return { page, pageSurface, named: groupSurfaces(surfaces, page), hoverOf };
}

function renderUtility(name: string, colours: SurfaceColours, surfaces: BrandSurfaces): string {
  const focus = colours[ColourRole.Focus];
  const primary = colours[ColourRole.Primary];
  const hover = primary ? surfaces.hoverOf(primary) : undefined;
  const declarations = [
    ...listRoleDeclarations(colours),
    ...(focus ? [`  --color-focus: ${focus};`] : []),
    ...(hover ? [`  --color-${PAGE_HOVER}: ${hover};`] : []),
    '  color: var(--color-text);',
    ...listPrimeDeclarations(colours),
  ];
  return `@utility on-${name} {\n${declarations.map(printDeclaration).join('\n')}\n}\n`;
}

/**
 * The surfaces' tokens for the theme: the page's focus ring, and each surface's background
 * (`--color-canvas`, `--color-footer`; the page's for a surface of the stack the brand does not name).
 */
export function listSurfaceTokens({ page, pageSurface, named }: BrandSurfaces): string[] {
  const focus = pageSurface[ColourRole.Focus];
  const backgrounds = listSurfaceNames(named).flatMap(name => {
    if (WITHOUT_BACKGROUND_TOKEN.has(name) || name in page) return [];
    const own = named.get(name);
    if (!own) return [`  --color-${name}: ${PAGE_BACKGROUND_TOKEN};`];
    const background = own[BACKGROUND];
    return background ? [`  --color-${name}: ${background};`] : [];
  });
  return [...(focus ? [`  --color-focus: ${focus};`] : []), ...backgrounds];
}

/** Every surface's `on-<surface>` utility, the stack's first. */
export function renderSurfaceUtilities(surfaces: BrandSurfaces): string {
  return listSurfaceNames(surfaces.named)
    .map(name => renderUtility(name, surfaces.named.get(name) ?? surfaces.pageSurface, surfaces))
    .join('\n');
}
