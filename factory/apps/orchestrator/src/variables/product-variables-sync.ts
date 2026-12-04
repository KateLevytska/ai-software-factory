// The Factory, not an agent, keeps the generated files in step with the product's variables: after
// every merge (and at start) it renders them in main and commits what changed, so a variable the
// owner approved at a gate reaches every layer, and a hand edit of a generated file is undone.
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, extname, join } from 'node:path';
import type { BrandLook } from '../../../../packages/contracts/src/index.ts';
import type { GitWorktrees } from '../runtime/worktrees.ts';
import { generateProductFiles } from './generate.ts';
import { parseYaml, type YamlValue } from '../quality/yaml-lite.ts';
import { printYaml } from './config-printer.ts';
import { readLogoSize } from './logo-size.ts';
import { mergeValues, PRODUCT_VARIABLES_FILE, readFactoryDefaults } from './product-variables.ts';
import { readFontList, resolveFonts } from './brand-fonts.ts';

export type VariablesOutcome =
  | { readonly files: readonly string[]; readonly head: string | null }
  | { readonly error: string }
  | null;

/** One icon of the approved brand: a PrimeIcon of the stack's set or an own SVG. */
export interface ApprovedIcon {
  readonly use: string;
  readonly primeIcon?: string;
  readonly file?: string;
}

/** One photo of the approved brand and how it lies in its slot. */
export interface ApprovedPhoto {
  readonly use: string;
  readonly file: string;
  readonly focus: string;
  readonly contentSide: string;
}

/**
 * What the owner approved at the brand gate — the whole brand, her choices on the card included:
 * the name, the colours, the fonts, the scheme, the logo, the favicon, the icons and the photos.
 */
export interface ApprovedBrand {
  readonly name: string;
  readonly palette: Readonly<Record<string, string>>;
  readonly fonts: { readonly heading: string; readonly body: string };
  /** What the page surface gives the theme's tokens (`text-secondary`, `danger`…), as hex. */
  readonly themeColours?: Readonly<Record<string, string>>;
  /** The look she chose on the card (corners, blur, field labels), when she changed it. */
  readonly look?: BrandLook;
  /** Repository paths of the logo and the favicon she approved (a chosen variant's file included). */
  readonly logo?: string;
  readonly favicon?: string;
  readonly scheme?: string;
  readonly icons?: readonly ApprovedIcon[];
  readonly photos?: readonly ApprovedPhoto[];
  /** Every other surface (a card, the header, the scrim, a glass card): its background and roles as hex. */
  readonly surfaces?: Readonly<Record<string, Readonly<Record<string, string>>>>;
}

/** The brand's own files: what every screen shows, whichever variant she chose. */
export enum BrandOwnFile {
  Logo = 'frontend/public/brand/logo.svg',
  Favicon = 'frontend/public/brand/favicon.svg',
}
const BRAND_ICONS_FOLDER = 'frontend/public/brand/icons';

/** `feature balcony` → `feature-balcony`: a key the variables and the configs read back as written. */
const toKey = (text: string): string =>
  text
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

type YamlMap = { [key: string]: YamlValue };

const asMap = (value: YamlValue | undefined): YamlMap =>
  typeof value === 'object' && value !== null && !Array.isArray(value) ? value : {};

/**
 * Where a chosen variant of an icon goes: over the file the app and the mockups draw now — the icon's
 * own file in the brand's folder, else the file of its PrimeIcon (`icons/<name>.svg`, drawn by name),
 * else a file named after its use.
 */
function findIconFile(icon: ApprovedIcon, current: YamlMap): string {
  const entry = asMap(current[toKey(icon.use)]);
  const file = typeof entry['file'] === 'string' ? entry['file'] : '';
  if (file.startsWith(`${BRAND_ICONS_FOLDER}/`)) return file;
  const primeIcon =
    icon.primeIcon ?? (typeof entry['primeIcon'] === 'string' ? entry['primeIcon'] : '');
  return `${BRAND_ICONS_FOLDER}/${primeIcon || toKey(icon.use)}.svg`;
}

const VARIABLES_HEADER =
  "# The product's own variables (level 3 of 3, over the domain's defaults). Written by the Factory\n# at a gate (brand, specification) or by a fix agreed with the owner — never by an agent.\n";

export interface ProductVariablesSyncOptions {
  readonly factoryRoot: string;
  /** Main working tree of the product repository. */
  readonly repoRoot: string;
  readonly domain: string;
  readonly worktrees: Pick<GitWorktrees, 'commitMain'>;
}

const describeError = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);

type PlaceFile = (chosen: string | undefined, own: string) => string | undefined;

/** An icon in the variables: its PrimeIcon, and its own file once a chosen one is in place. */
function describeIcon(icon: ApprovedIcon, place: PlaceFile, current: YamlMap): YamlMap {
  const primeIcon: YamlMap = icon.primeIcon ? { primeIcon: icon.primeIcon } : {};
  if (!icon.file) return primeIcon;
  const file = place(icon.file, findIconFile(icon, current));
  return { ...primeIcon, ...(file ? { file } : {}) };
}

/** The logo's own size, read from its file in the repository: none when it cannot be read. */
function describeLogoSize(repoRoot: string, logo: string | undefined): YamlMap {
  const size = logo ? readLogoSize(join(repoRoot, logo)) : null;
  return size ? { [WholeBrandKey.LogoSize]: { width: size.width, height: size.height } } : {};
}

/** The approval's lists, each only when the approval gives it: one it omits stays as it was. */
function describeLists(brand: ApprovedBrand, place: PlaceFile, current: YamlMap): YamlMap {
  const currentIcons = asMap(current[WholeBrandKey.Icons]);
  const { icons, photos, surfaces } = brand;
  return {
    ...(icons
      ? {
          [WholeBrandKey.Icons]: Object.fromEntries(
            icons.map(icon => [toKey(icon.use), describeIcon(icon, place, currentIcons)])
          ),
        }
      : {}),
    ...(photos
      ? {
          [WholeBrandKey.Photos]: Object.fromEntries(
            photos.map(({ use, file, focus, contentSide }) => [
              toKey(use),
              { file, focus, contentSide },
            ])
          ),
        }
      : {}),
    ...(surfaces
      ? {
          [WholeBrandKey.Surfaces]: Object.fromEntries(
            Object.entries(surfaces).map(([name, colours]) => [toKey(name), { ...colours }])
          ),
        }
      : {}),
  };
}

/** The brand's files, scheme and lists as the variables hold them, keyed by use. */
function describeFiles(
  brand: ApprovedBrand,
  place: PlaceFile,
  { repoRoot, current }: { readonly repoRoot: string; readonly current: YamlMap }
): YamlMap {
  const logo = place(brand.logo, BrandOwnFile.Logo);
  const favicon = place(brand.favicon, BrandOwnFile.Favicon);
  return {
    ...(brand.scheme ? { scheme: brand.scheme } : {}),
    ...(logo ? { logo } : {}),
    ...describeLogoSize(repoRoot, logo),
    ...(favicon ? { favicon } : {}),
    ...describeLists(brand, place, current),
  };
}

/**
 * The keys of the brand an approval gives whole when it names them: what it no longer names is
 * gone, and the Factory's default fills the gap. The logo's size goes with the logo: measured from
 * the new file, or gone when it cannot be read, so the default applies and never a stale size.
 */
export enum WholeBrandKey {
  Colors = 'colors',
  Icons = 'icons',
  Photos = 'photos',
  Surfaces = 'surfaces',
  LogoSize = 'logoSize',
}
const LOGO = 'logo';

/** The brand after an approval: every whole key it gives replaced, the rest merged key by key. */
function replaceWhole(merged: YamlMap, approved: YamlMap): YamlMap {
  const given = Object.values(WholeBrandKey).filter(
    key => key in approved || (key === WholeBrandKey.LogoSize && LOGO in approved)
  );
  const kept = Object.entries(merged).filter(([key]) => !given.some(whole => whole === key));
  const replaced = Object.entries(approved).filter(([key]) => given.some(whole => whole === key));
  return Object.fromEntries([...kept, ...replaced]);
}

export class ProductVariablesSync {
  private running: Promise<VariablesOutcome> | null = null;
  private readonly options: ProductVariablesSyncOptions;

  constructor(options: ProductVariablesSyncOptions) {
    this.options = options;
  }

  /** Renders the generated files in main and commits those that changed; one at a time. */
  refresh(): Promise<VariablesOutcome> {
    if (this.running) return this.running;
    const { repoRoot } = this.options;
    if (!existsSync(join(repoRoot, PRODUCT_VARIABLES_FILE))) return Promise.resolve(null);
    this.running = this.regenerate().finally(() => {
      this.running = null;
    });
    return this.running;
  }

  /**
   * The approved brand becomes the product's variables — its one home: the name, the colours, the
   * fonts, the scheme, the logo and its size (read from the file), the favicon, the icons and the photos. A chosen variant's file is
   * put in place of the brand's own file by the Factory, not left to an agent (run-10: the choice
   * lived only on the card and a rework brought the old logo back). Then every layer follows.
   */
  async recordBrand(brand: ApprovedBrand): Promise<VariablesOutcome> {
    const file = join(this.options.repoRoot, PRODUCT_VARIABLES_FILE);
    if (!existsSync(file)) return null;
    const placed: string[] = [];
    const place = (chosen: string | undefined, own: string): string | undefined => {
      const settled = this.placeChosenFile(chosen, own);
      if (settled === own && chosen !== own) placed.push(own);
      return settled;
    };
    const current = asMap(parseYaml(readFileSync(file, 'utf8')));
    const approved: YamlMap = {
      // The palette wins where a token is also a palette name: it is the owner's own choice.
      [WholeBrandKey.Colors]: { ...brand.themeColours, ...brand.palette },
      fonts: this.resolveApprovedFonts(brand.fonts),
      ...(brand.look ? { ...brand.look } : {}),
      ...describeFiles(brand, place, {
        repoRoot: this.options.repoRoot,
        current: asMap(current['brand']),
      }),
    };
    const merged = mergeValues(current, { identity: { name: brand.name }, brand: approved });
    const updated = { ...merged, brand: replaceWhole(asMap(merged['brand']), approved) };
    writeFileSync(file, `${VARIABLES_HEADER}${printYaml(updated)}\n`);
    try {
      await this.options.worktrees.commitMain(
        [PRODUCT_VARIABLES_FILE, ...placed],
        'Record the approved brand in product.variables.yaml\n\nBy the Factory at the brand gate: the whole brand, the files she chose in place of its own.'
      );
    } catch (error) {
      return { error: describeError(error) };
    }
    return this.refresh();
  }

  /**
   * The fonts as the theme, the page and the prototype load them (resolveFonts): each by its
   * family in the Factory's list, the Factory's default for one outside it — never a family no
   * layer loads (final audit: PRODUCT_CONFIG named the designer's font while the theme had the default).
   */
  private resolveApprovedFonts(fonts: ApprovedBrand['fonts']): YamlMap {
    const { factoryRoot } = this.options;
    const defaults = asMap(asMap(readFactoryDefaults(factoryRoot)['brand'])['fonts']);
    const resolved = resolveFonts(readFontList(factoryRoot), { ...fonts }, defaults);
    const families = Object.entries(resolved).map(([role, option]): [string, string] => [
      role,
      option.family,
    ]);
    return { ...fonts, ...Object.fromEntries(families) };
  }

  /**
   * A chosen file copied over the brand's own (a variant of the logo onto logo.svg): the path
   * every screen shows. A file of another type, or none in main, stays where it is.
   */
  private placeChosenFile(chosen: string | undefined, own: string): string | undefined {
    if (!chosen || chosen === own || extname(chosen) !== extname(own)) return chosen;
    const source = join(this.options.repoRoot, chosen);
    if (!existsSync(source)) return chosen;
    const target = join(this.options.repoRoot, own);
    mkdirSync(dirname(target), { recursive: true });
    copyFileSync(source, target);
    return own;
  }

  private async regenerate(): Promise<VariablesOutcome> {
    try {
      const files = generateProductFiles({ ...this.options, check: false });
      if (!files.length) return null;
      const head = await this.options.worktrees.commitMain(
        files,
        `Generate the product's variables into ${files.join(', ')}\n\nBy the Factory from ${PRODUCT_VARIABLES_FILE} and its defaults.`
      );
      return { files, head };
    } catch (error) {
      return { error: describeError(error) };
    }
  }
}
