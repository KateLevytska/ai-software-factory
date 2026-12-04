// The brand's fonts (DEF-DS-08): one list, factory/core/defaults/fonts.yaml, holds the families a
// brand chooses from. From the chosen families the Factory builds every font value a product has —
// the CSS stack of the theme's tokens, the Google Fonts links of the page's head and of the
// prototype —, so no file names a font's address or writes a font stack by hand.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  FontCategory,
  FontRole,
  findFontOption,
  type BrandFontChoice,
  type BrandFontOption,
} from '../../../../packages/contracts/src/index.ts';
import { parseYaml, type YamlValue } from '../quality/yaml-lite.ts';

export const FONT_LIST_FILE = 'factory/core/defaults/fonts.yaml';
/** Text shows at once in the fallback and takes the brand's font when it has loaded. */
const FONT_DISPLAY = 'swap';

/** The Factory's font list as the generator reads it. */
export interface FontList {
  readonly options: readonly BrandFontOption[];
  /** The weights every family is loaded in. */
  readonly weights: readonly number[];
  /** The font CDN's CSS API (css2). */
  readonly stylesheet: string;
  /** The origin the CDN serves the font files from. */
  readonly files: string;
}

/** The option of the list each role uses; a role without one has no font of the brand. */
export type ResolvedFonts = Readonly<Partial<Record<FontRole, BrandFontOption>>>;

/** How a link of the page's head serves the fonts. */
export enum FontLinkRel {
  Preconnect = 'preconnect',
  Stylesheet = 'stylesheet',
}

/** One `<link>` of the page's head that loads the brand's fonts. */
export interface FontLink {
  readonly rel: FontLinkRel;
  readonly href: string;
  /** The font files are fetched in CORS mode: their early connection must be one too. */
  readonly crossorigin?: boolean;
}

type ValueMap = Readonly<Record<string, YamlValue>>;

const asMap = (value: YamlValue | undefined): ValueMap =>
  typeof value === 'object' && value !== null && !Array.isArray(value) ? value : {};

function readText(values: ValueMap, key: string, path = key): string {
  const value = values[key];
  if (typeof value !== 'string' || !value.trim())
    throw new Error(`${FONT_LIST_FILE}: ${path} must be text`);
  return value.trim();
}

function readWeights(values: ValueMap): number[] {
  const weights = values['weights'];
  if (!Array.isArray(weights) || !weights.length || weights.some(item => !Number.isInteger(item)))
    throw new Error(`${FONT_LIST_FILE}: weights must list whole numbers`);
  return weights.map(Number);
}

/** The families of one category, each with its stack: the family, then the category's fallback. */
function readCategory(category: FontCategory, values: ValueMap): BrandFontOption[] {
  const path = `categories.${category}`;
  const fallback = readText(values, 'fallback', `${path}.fallback`);
  const families = values['families'];
  if (!Array.isArray(families) || families.some(family => typeof family !== 'string'))
    throw new Error(`${FONT_LIST_FILE}: ${path}.families must list family names`);
  return families.map(family => ({
    family: String(family),
    category,
    stack: `'${String(family)}', ${fallback}`,
  }));
}

/** The list as the Factory uses it; a missing or wrong value stops the Factory instead of a guess. */
export function toFontList(source: YamlValue): FontList {
  const values = asMap(source);
  const categories = asMap(values['categories']);
  return {
    options: Object.values(FontCategory).flatMap(category =>
      category in categories ? readCategory(category, asMap(categories[category])) : []
    ),
    weights: readWeights(values),
    stylesheet: readText(values, 'stylesheet'),
    files: readText(values, 'files'),
  };
}

/** The Factory's font list; none when the Factory has no list (a test's own root). */
export function readFontList(factoryRoot: string): FontList | undefined {
  const file = join(factoryRoot, FONT_LIST_FILE);
  return existsSync(file) ? toFontList(parseYaml(readFileSync(file, 'utf8'))) : undefined;
}

/** A role's option: the brand's family, else the Factory's default (a family outside the list is never loaded). */
function resolveRole(
  list: FontList,
  role: FontRole,
  { fonts, defaults }: { readonly fonts: ValueMap; readonly defaults: ValueMap }
): BrandFontOption | undefined {
  const named = (values: ValueMap): BrandFontOption | undefined =>
    typeof values[role] === 'string'
      ? findFontOption(list.options, String(values[role]))
      : undefined;
  return named(fonts) ?? named(defaults);
}

/** The options the brand's fonts name (`brand.fonts`), the Factory's defaults where they name none of the list. */
export function resolveFonts(
  list: FontList | undefined,
  fonts: YamlValue | undefined,
  defaults: YamlValue | undefined
): ResolvedFonts {
  if (!list) return {};
  return Object.fromEntries(
    Object.values(FontRole).flatMap(role => {
      const option = resolveRole(list, role, { fonts: asMap(fonts), defaults: asMap(defaults) });
      return option ? [[role, option]] : [];
    })
  );
}

/** The families the page loads: each once, the heading's first. */
export const listFamilies = (fonts: ResolvedFonts): string[] => [
  ...new Set(Object.values(FontRole).flatMap(role => fonts[role]?.family ?? [])),
];

/** `Open Sans` → `Open+Sans`: a family as the css2 API names it. */
const toQueryFamily = (family: string): string => family.trim().replace(/\s+/g, '+');

/**
 * The css2 address that loads the families in the list's weights:
 * `…/css2?family=Open+Sans:wght@400;500;600;700&family=Lora:wght@…&display=swap`. It names no
 * subset: the API serves every script of a family with its unicode-range, and the browser fetches
 * only the files of the letters a page shows (Cyrillic, Latin).
 */
export function buildFontStylesheetUrl(list: FontList, families: readonly string[]): string {
  const axis = `wght@${list.weights.join(';')}`;
  const query = [...new Set(families)].map(family => `family=${toQueryFamily(family)}:${axis}`);
  return `${list.stylesheet}?${[...query, `display=${FONT_DISPLAY}`].join('&')}`;
}

/** The page's links for the families: an early connection to the CDN and its files, then its stylesheet. */
export function listFontLinks(list: FontList | undefined, families: readonly string[]): FontLink[] {
  if (!list || !families.length) return [];
  return [
    { rel: FontLinkRel.Preconnect, href: new URL(list.stylesheet).origin },
    { rel: FontLinkRel.Preconnect, href: list.files, crossorigin: true },
    { rel: FontLinkRel.Stylesheet, href: buildFontStylesheetUrl(list, families) },
  ];
}

/** Every font of the list for the brand card, with the one stylesheet that loads them all. */
export const describeFontChoice = (list: FontList): BrandFontChoice => ({
  options: list.options,
  stylesheet: buildFontStylesheetUrl(
    list,
    list.options.map(option => option.family)
  ),
});

/** The brand card's choice of fonts; none when the Factory has no list. */
export function readFontChoice(factoryRoot: string): BrandFontChoice | undefined {
  const list = readFontList(factoryRoot);
  return list ? describeFontChoice(list) : undefined;
}
