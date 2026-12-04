#!/usr/bin/env node
// The designer's icon export: every icon the mockups name becomes a file of the brand's icon folder
// (frontend/public/brand/icons/<name>.svg), the one folder the frontend draws icons from. A PrimeIcon
// comes from the stack's set (primeicons.json beside this script), so its shape is the library's;
// an own icon of the brand is drawn by the designer and never overwritten. Run it from the frontend
// after the mockups change:
//
//   node public/mockups/_factory/export-icons.mjs
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const MOCKUPS_DIR = resolve(HERE, '..');
const ICONS_DIR = resolve(HERE, '../../brand/icons');
const ICON_SET = join(HERE, 'primeicons.json');
const PAGE = '.html';
/** An icon a mockup names: `<ht-icon name="…">` or a component's `icon="…"` (any product prefix). */
const NAMED_ICON = /<[a-z][a-z0-9]*-icon\b[^>]*?\sname="([a-z0-9-]+)"|\sicon="([a-z0-9-]+)"/g;
const SVG_OPENING = /^<svg\b[^>]*>/;
/** What the app's `<use href="….svg#icon">` points at, and the size the drawing element sets. */
const OWN_ATTRIBUTES = /\s(?:id|width|height)="[^"]*"/g;

/** The icon names of pages, each once, in the order they first appear. */
export const listNamedIcons = pages => [
  ...new Set(
    pages.flatMap(text => [...text.matchAll(NAMED_ICON)].map(match => match[1] ?? match[2]))
  ),
];

/** A PrimeIcon as a file of the brand: the root is `#icon` and takes the size of where it is drawn. */
export const formatBrandIcon = markup =>
  markup.replace(
    SVG_OPENING,
    opening => `${opening.replace(OWN_ATTRIBUTES, '').slice(0, -1)} id="icon">`
  );

/**
 * Writes the PrimeIcons the mockups name and the folder lacks. Returns the names written and the
 * names that are neither in the folder nor in the set: the designer draws those.
 */
export function exportIcons({ mockupsDir, iconsDir, set }) {
  const pages = readdirSync(mockupsDir)
    .filter(name => name.endsWith(PAGE))
    .sort()
    .map(name => readFileSync(join(mockupsDir, name), 'utf8'));
  const absent = listNamedIcons(pages).filter(name => !existsSync(join(iconsDir, `${name}.svg`)));
  const written = absent.filter(name => name in set);
  mkdirSync(iconsDir, { recursive: true });
  for (const name of written)
    writeFileSync(join(iconsDir, `${name}.svg`), `${formatBrandIcon(set[name])}\n`);
  return { written, missing: absent.filter(name => !(name in set)) };
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const set = JSON.parse(readFileSync(ICON_SET, 'utf8'));
  const { written, missing } = exportIcons({ mockupsDir: MOCKUPS_DIR, iconsDir: ICONS_DIR, set });
  console.log(
    `${written.length} icon(s) written to public/brand/icons/: ${written.join(', ') || '—'}`
  );
  if (missing.length) {
    console.error(
      `not in the stack's set, draw them as own icons (public/brand/icons/<name>.svg, root id="icon"): ${missing.join(', ')}`
    );
    process.exitCode = 1;
  }
}
