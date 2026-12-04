// The generated block of the page's head (index.html): the page's title (identity.name), its icon
// (brand.favicon) and the links of the brand's fonts (brand.fonts, DEF-DS-08), between the
// Factory's markers. The skeleton's hand part names none of them, so a rename or a new favicon on
// the brand card reaches the browser's tab without a code change; no service sets the title again.
import { extname } from 'node:path';
import type { FontLink } from './brand-fonts.ts';
import { printVoidTag, type HtmlAttribute } from './html-printer.ts';

const BLOCK_START =
  '<!-- <product-variables> identity.name, brand.favicon and brand.fonts, generated from product.variables.yaml: never edit by hand -->';
const BLOCK_END = '<!-- </product-variables> -->';
const HEAD_BLOCK = /[ \t]*<!-- <product-variables>[\s\S]*?<!-- <\/product-variables> -->\n?/;
const HEAD_END = /^([ \t]*)<\/head>/m;
const CHILD_INDENT = '  ';
const LINK_TAG = 'link';
const ICON_REL = 'icon';
/** The folder of the product repository the app serves from its root (to-public-url.util.ts). */
const PUBLIC_FOLDER = 'frontend/public';

/** The media type of an icon by its file's extension; another kind of file goes without one. */
const ICON_TYPES: Readonly<Record<string, string>> = {
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

/** What the generated block holds; each part only when the variables give it. */
export interface PageHead {
  /** identity.name: the browser's tab and a bookmark read it. */
  readonly title?: string;
  /** brand.favicon, as the variables name it (`frontend/public/brand/favicon.svg`). */
  readonly favicon?: string;
  readonly fontLinks: readonly FontLink[];
}

/** `frontend/public/brand/favicon.svg` → `/brand/favicon.svg`: the file as the app serves it. */
export const toPublicUrl = (file: string): string =>
  file.startsWith(`${PUBLIC_FOLDER}/`) ? file.slice(PUBLIC_FOLDER.length) : file;

/** A text as HTML reads it back: `&`, `<` and `>` escaped. */
const escapeText = (text: string): string =>
  text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

const toFontAttributes = (link: FontLink): HtmlAttribute[] => [
  { name: 'rel', value: link.rel },
  { name: 'href', value: link.href },
  ...(link.crossorigin ? [{ name: 'crossorigin' }] : []),
];

/** `<link rel="icon" type="image/svg+xml" href="/brand/favicon.svg" />`. */
function toIconAttributes(favicon: string): HtmlAttribute[] {
  const type = ICON_TYPES[extname(favicon).toLowerCase()];
  return [
    { name: 'rel', value: ICON_REL },
    ...(type ? [{ name: 'type', value: type }] : []),
    { name: 'href', value: toPublicUrl(favicon) },
  ];
}

/** The block's tags, each on its line at the indent. */
function listHeadTags(head: PageHead, indent: string): string[] {
  return [
    ...(head.title ? [`${indent}<title>${escapeText(head.title)}</title>`] : []),
    ...(head.favicon ? [printVoidTag(LINK_TAG, toIconAttributes(head.favicon), indent)] : []),
    ...head.fontLinks.map(link => printVoidTag(LINK_TAG, toFontAttributes(link), indent)),
  ];
}

/**
 * index.html with the generated block in its head: replaced, or put before `</head>`; without a
 * title, an icon or a font, without the block.
 */
export function placeHeadBlock(index: string, head: PageHead): string {
  const rest = index.replace(HEAD_BLOCK, '');
  const end = HEAD_END.exec(rest);
  if (!end) return rest;
  const indent = `${end[1] ?? ''}${CHILD_INDENT}`;
  const tags = listHeadTags(head, indent);
  if (!tags.length) return rest;
  const block = [`${indent}${BLOCK_START}`, ...tags, `${indent}${BLOCK_END}`, ''].join('\n');
  return `${rest.slice(0, end.index)}${block}${rest.slice(end.index)}`;
}
