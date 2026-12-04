// The logo file's own size (run-12: brand.config.ts held 180 × 48 by hand, then 196 × 40, while the
// approved logo was 150 × 40): the Factory reads it from the file when it records the brand, into
// product.variables.yaml → brand.logoSize, and the templates take it from PRODUCT_CONFIG.
import { existsSync, readFileSync } from 'node:fs';
import { extname } from 'node:path';

/** The intrinsic size NgOptimizedImage needs: the shown height is the theme's. */
export interface LogoSize {
  readonly width: number;
  readonly height: number;
}

const SVG_EXTENSION = '.svg';
const PNG_EXTENSION = '.png';
/** A PNG starts with its signature, then the IHDR chunk: width and height as 32-bit big-endian numbers. */
const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const PNG_WIDTH_OFFSET = 16;
const PNG_HEIGHT_OFFSET = 20;
const PNG_HEADER_BYTES = 24;
const SVG_TAG = /<svg\b[^>]*>/i;
/** A length in user units or pixels: a percentage or an `em` is no intrinsic size. */
const PIXEL_LENGTH = /^\s*(\d+(?:\.\d+)?)\s*(?:px)?\s*$/;
const VIEW_BOX_NUMBERS = 4;

const readAttribute = (tag: string, name: string): string | undefined =>
  new RegExp(`\\s${name}\\s*=\\s*["']([^"']*)["']`, 'i').exec(tag)?.[1];

function readLength(tag: string, name: string): number | null {
  const match = PIXEL_LENGTH.exec(readAttribute(tag, name) ?? '');
  const length = match ? Number(match[1]) : NaN;
  return length > 0 ? length : null;
}

/** `viewBox="0 0 150 40"` → 150 × 40. */
function readViewBox(tag: string): LogoSize | null {
  const numbers = (readAttribute(tag, 'viewBox') ?? '')
    .trim()
    .split(/[\s,]+/)
    .map(Number);
  if (numbers.length !== VIEW_BOX_NUMBERS) return null;
  const [, , width = NaN, height = NaN] = numbers;
  return width > 0 && height > 0 ? { width, height } : null;
}

/** An SVG's size: its width and height in pixels, else its viewBox; null when it has neither. */
export function readSvgSize(svg: string): LogoSize | null {
  const tag = SVG_TAG.exec(svg)?.[0];
  if (!tag) return null;
  const width = readLength(tag, 'width');
  const height = readLength(tag, 'height');
  return width && height ? { width, height } : readViewBox(tag);
}

/** A PNG's size from its header; null when the bytes are not a PNG. */
export function readPngSize(bytes: Buffer): LogoSize | null {
  if (bytes.length < PNG_HEADER_BYTES) return null;
  if (!bytes.subarray(0, PNG_SIGNATURE.length).equals(PNG_SIGNATURE)) return null;
  const width = bytes.readUInt32BE(PNG_WIDTH_OFFSET);
  const height = bytes.readUInt32BE(PNG_HEIGHT_OFFSET);
  return width > 0 && height > 0 ? { width, height } : null;
}

/** The size of a logo file, an SVG or a PNG; null when it is missing or has no size to read. */
export function readLogoSize(file: string): LogoSize | null {
  if (!existsSync(file)) return null;
  const extension = extname(file).toLowerCase();
  if (extension === SVG_EXTENSION) return readSvgSize(readFileSync(file, 'utf8'));
  if (extension === PNG_EXTENSION) return readPngSize(readFileSync(file));
  return null;
}
