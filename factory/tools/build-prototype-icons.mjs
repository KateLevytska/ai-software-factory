#!/usr/bin/env node
// Builds the PrimeIcons map of the clickable prototype (factory/core/design/prototype/primeicons.json):
// every icon of @primeicons/core as an SVG document, by name. The designer's export-icons.mjs writes
// the icons the mockups name from it into the brand's folder (frontend/public/brand/icons/), which
// the prototype and the product both draw from. Run it when the stack's PrimeIcons version changes:
//
//   node tools/build-prototype-icons.mjs
import { readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const ICONS_DIR = join(ROOT, 'sandbox/node_modules/@primeicons/core/dist/esm/icons');
const TARGET = join(ROOT, 'factory/core/design/prototype/primeicons.json');
const ICON_FILE = '.mjs';
/** Attributes of a node that only the PrimeIcons renderer uses. */
const RENDERER_ATTRIBUTES = new Set(['key']);

const escapeAttribute = value => String(value).replaceAll('&', '&amp;').replaceAll('"', '&quot;');

const formatAttributes = attributes =>
  Object.entries(attributes)
    .filter(([name]) => !RENDERER_ATTRIBUTES.has(name))
    .map(([name, value]) => ` ${name}="${escapeAttribute(value)}"`)
    .join('');

/** A PrimeIcons node `[tag, attributes, children?]` as markup. */
const formatNode = ([tag, attributes, children = []]) =>
  `<${tag}${formatAttributes(attributes)}>${children.map(formatNode).join('')}</${tag}>`;

/** An icon of @primeicons/core (`{ svg, nodes }`) as an SVG document. */
export const formatIcon = icon =>
  `<svg${formatAttributes(icon.svg)}>${icon.nodes.map(formatNode).join('')}</svg>`;

async function readIcon(file) {
  const exports = await import(pathToFileURL(join(ICONS_DIR, file)).href);
  const [icon] = Object.values(exports);
  return [icon.name, formatIcon(icon)];
}

async function buildIconMap() {
  const files = readdirSync(ICONS_DIR)
    .filter(file => file.endsWith(ICON_FILE))
    .sort();
  return Object.fromEntries(await Promise.all(files.map(readIcon)));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const icons = await buildIconMap();
  writeFileSync(TARGET, `${JSON.stringify(icons)}\n`);
  console.log(`${Object.keys(icons).length} icons → ${TARGET}`);
}
