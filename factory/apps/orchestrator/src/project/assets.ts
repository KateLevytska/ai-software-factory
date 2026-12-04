// Brand assets of the project (C_local): images the product owner provides at the
// start (logo, favicon, photos). They live in the Project layer
// (factory/projects/<id>/assets/) and are copied into the product repository
// (frontend/public/brand/), committed on main, so every task's branch has them and
// the designer and the frontend agent build on them instead of inventing their own.
import { execFileSync } from 'node:child_process';
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { extname, isAbsolute, join, relative, resolve } from 'node:path';
import type { BrandAsset } from '../../../../packages/contracts/src/index.ts';
import { FACTORY_ROOT } from '../composition/factory-root.ts';
import { readPhotoRules } from '../variables/photo-rules.ts';
import { describeUnsafeSvg } from './svg-safety.ts';

export const ASSET_TYPES: Readonly<Record<string, string>> = {
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
};
const NAME = /^[A-Za-z0-9][\w.-]{0,80}$/;
/** The server's limit of one file: `photos.maxUploadBytes` of the Factory defaults (DEF-IMG-01). */
export const MAX_ASSET_BYTES = readPhotoRules(FACTORY_ROOT).maxUploadBytes;
const BYTES_PER_MIB = 1_048_576;
/** Where the product's frontend serves them from. */
export const BRAND_DIR = 'frontend/public/brand';
/** Sample content (hotel photos for contract mocks and seeds): factory/projects/<id>/samples/ → here. */
export const SAMPLES_DIR = 'frontend/public/samples';

/** The project's folder of sample content in the Project layer. */
export function findSamplesSource(factoryRoot: string, project: string): string {
  return join(factoryRoot, 'factory', 'projects', project, 'samples');
}

/** The owner's files of a project: the brand, or the photos of the home page's cards (DEF-UI-04). */
export enum AssetFolder {
  Brand = 'brand',
  Cards = 'cards',
}

/** Where each folder lives in the Project layer, where the product serves it, and its API path. */
const FOLDERS: Readonly<Record<AssetFolder, { source: string; target: string; api: string }>> = {
  [AssetFolder.Brand]: { source: 'assets', target: BRAND_DIR, api: '/api/project/assets/' },
  [AssetFolder.Cards]: {
    source: 'samples/cards',
    target: `${SAMPLES_DIR}/cards`,
    api: '/api/project/cards/',
  },
};

export class BrandAssets {
  private readonly dir: string;
  private readonly workspaceRoot: string | null;
  private readonly folder: (typeof FOLDERS)[AssetFolder];
  private readonly replacesOtherFormats: boolean;

  constructor(options: {
    factoryRoot: string;
    project: string;
    workspaceRoot: string | null;
    folder?: AssetFolder;
  }) {
    const kind = options.folder ?? AssetFolder.Brand;
    this.folder = FOLDERS[kind];
    this.dir = join(
      options.factoryRoot,
      'factory',
      'projects',
      options.project,
      this.folder.source
    );
    this.workspaceRoot = options.workspaceRoot;
    // card-2.jpg replaces card-2.webp: one photo per card, whatever its format.
    this.replacesOtherFormats = kind === AssetFolder.Cards;
  }

  list(): BrandAsset[] {
    if (!existsSync(this.dir)) return [];
    return readdirSync(this.dir)
      .filter(name => ASSET_TYPES[extname(name).toLowerCase()])
      .sort()
      .map(name => ({
        name,
        size: statSync(join(this.dir, name)).size,
        url: `${this.folder.api}${encodeURIComponent(name)}`,
      }));
  }

  findFile(name: string): { data: Buffer; type: string } | null {
    if (!NAME.test(name)) return null;
    const path = join(this.dir, name);
    const type = ASSET_TYPES[extname(name).toLowerCase()];
    return type && existsSync(path) ? { data: readFileSync(path), type } : null;
  }

  /** Saves an asset in the Project layer and commits it into the product repository on main. */
  save(name: string, data: Buffer): BrandAsset {
    if (!NAME.test(name) || !ASSET_TYPES[extname(name).toLowerCase()])
      throw new Error('an asset is an svg, png, ico, jpg or webp file with a plain name');
    if (data.length === 0 || data.length > MAX_ASSET_BYTES)
      throw new Error(`an asset is at most ${MAX_ASSET_BYTES / BYTES_PER_MIB} MB`);
    if (extname(name).toLowerCase() === '.svg') checkSvg(name, data.toString('utf8'));
    mkdirSync(this.dir, { recursive: true });
    this.removeOtherFormats(this.dir, name);
    writeFileSync(join(this.dir, name), data);
    if (this.workspaceRoot && existsSync(this.workspaceRoot)) {
      const target = join(this.workspaceRoot, this.folder.target);
      mkdirSync(target, { recursive: true });
      this.removeOtherFormats(target, name);
      copyFileSync(join(this.dir, name), join(target, name));
      try {
        const runGit = (...args: string[]) =>
          execFileSync(
            'git',
            ['-c', 'user.name=AI Software Factory', '-c', 'user.email=factory@localhost', ...args],
            { cwd: this.workspaceRoot!, stdio: 'ignore' }
          );
        runGit('add', '-A', this.folder.target);
        runGit(
          'commit',
          '-q',
          '--no-verify',
          '-m',
          `Brand asset ${name} provided by the product owner`
        );
      } catch {
        // unchanged file or not a git repository: the copy is there either way
      }
    }
    return { name, size: data.length, url: `${this.folder.api}${encodeURIComponent(name)}` };
  }

  /** The same file in another format (card-2.webp before card-2.jpg) goes when a card's photo is replaced. */
  private removeOtherFormats(dir: string, name: string): void {
    if (!this.replacesOtherFormats || !existsSync(dir)) return;
    const stem = name.slice(0, name.length - extname(name).length);
    for (const other of readdirSync(dir))
      if (other !== name && other.slice(0, other.length - extname(other).length) === stem)
        rmSync(join(dir, other), { force: true });
  }
}

/** An SVG the owner provides is an SVG document and a plain picture (S-5). */
function checkSvg(name: string, text: string): void {
  if (!/<svg[\s>]/i.test(text)) throw new Error(`${name} is not an SVG document`);
  const unsafe = describeUnsafeSvg(name, text);
  if (unsafe) throw new Error(unsafe);
}

/** An image of the product repository (main), e.g. the designer's logo on an approval card. */
export function findWorkspaceImage(
  workspaceRoot: string | null,
  path: string
): { data: Buffer; type: string } | null {
  if (!workspaceRoot) return null;
  const type = ASSET_TYPES[extname(path).toLowerCase()];
  const file = resolve(workspaceRoot, path);
  const rel = relative(workspaceRoot, file);
  if (!type || rel.startsWith('..') || isAbsolute(rel) || !existsSync(file)) return null;
  return { data: readFileSync(file), type };
}
