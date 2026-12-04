// What the page audit measures, without a browser: PNG pixels of a screenshot, colours laid over
// each other, the WCAG 2.2 contrast a text needs, and whether a screen opened as itself or sent the
// browser elsewhere. Node built-ins only, so the Factory runs it with the Playwright the QA sandbox
// already has (design review, run-6).
import { join } from 'node:path';
import { inflateSync } from 'node:zlib';

/** WCAG 2.2 1.4.3: normal text 4.5:1, large text (24 px, or 18.66 px bold) 3:1. */
export const NORMAL_TEXT_CONTRAST = 4.5;
export const LARGE_TEXT_CONTRAST = 3;
const LARGE_TEXT_PX = 24;
const LARGE_BOLD_TEXT_PX = 18.66;
const BOLD_WEIGHT = 700;

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const CHUNK_HEADER_BYTES = 8;
const CHUNK_CRC_BYTES = 4;
const BIT_DEPTH_8 = 8;
/** PNG colour types with 8-bit samples: RGB and RGBA. */
const CHANNELS_OF = new Map([
  [2, 3],
  [6, 4],
]);
const FILTER = { None: 0, Sub: 1, Up: 2, Average: 3, Paeth: 4 };
const CHANNEL_MAX = 255;
const OPAQUE = 1;

const SRGB_LINEAR_LIMIT = 0.04045;
const SRGB_SLOPE = 12.92;
const SRGB_OFFSET = 0.055;
const SRGB_GAMMA = 2.4;
const LUMINANCE_WEIGHTS = [0.2126, 0.7152, 0.0722];
const CONTRAST_FLARE = 0.05;
const RATIO_PRECISION = 100;

/** The contrast a text of this size and weight needs. */
export function findRequiredContrast(fontSizePx, fontWeight) {
  const large =
    fontSizePx >= LARGE_TEXT_PX || (fontSizePx >= LARGE_BOLD_TEXT_PX && fontWeight >= BOLD_WEIGHT);
  return large ? LARGE_TEXT_CONTRAST : NORMAL_TEXT_CONTRAST;
}

/** A colour `top` (0–255 channels, alpha 0–1) laid over an opaque `bottom`. */
export function layColour(top, bottom) {
  const mix = channel => Math.round(top[channel] * top.alpha + bottom[channel] * (1 - top.alpha));
  return { red: mix('red'), green: mix('green'), blue: mix('blue'), alpha: OPAQUE };
}

/** Layers from the nearest to the farthest, laid over each other on `base` (the canvas behind the page). */
export function layColours(layers, base) {
  return [...layers].reverse().reduce((below, layer) => layColour(layer, below), base);
}

const decodeChannel = value => {
  const encoded = value / CHANNEL_MAX;
  return encoded <= SRGB_LINEAR_LIMIT
    ? encoded / SRGB_SLOPE
    : ((encoded + SRGB_OFFSET) / (1 + SRGB_OFFSET)) ** SRGB_GAMMA;
};

/** Relative luminance of an opaque colour (WCAG 2.2). */
export function measureLuminance(colour) {
  return [colour.red, colour.green, colour.blue]
    .map(decodeChannel)
    .reduce((sum, linear, index) => sum + linear * LUMINANCE_WEIGHTS[index], 0);
}

/** Contrast of two luminances, rounded down to two decimals so 4.499 never passes as 4.5. */
export function measureLuminanceContrast(first, second) {
  const lighter = Math.max(first, second);
  const darker = Math.min(first, second);
  const ratio = (lighter + CONTRAST_FLARE) / (darker + CONTRAST_FLARE);
  return Math.floor(ratio * RATIO_PRECISION) / RATIO_PRECISION;
}

export const formatColour = colour =>
  `#${[colour.red, colour.green, colour.blue].map(value => value.toString(16).padStart(2, '0')).join('')}`;

function readChunks(buffer) {
  const chunks = [];
  for (let offset = PNG_SIGNATURE.length; offset < buffer.length;) {
    const length = buffer.readUInt32BE(offset);
    const type = buffer.toString('ascii', offset + 4, offset + CHUNK_HEADER_BYTES);
    const start = offset + CHUNK_HEADER_BYTES;
    chunks.push({ type, data: buffer.subarray(start, start + length) });
    offset = start + length + CHUNK_CRC_BYTES;
  }
  return chunks;
}

function predictPaeth(left, up, upLeft) {
  const estimate = left + up - upLeft;
  const toLeft = Math.abs(estimate - left);
  const toUp = Math.abs(estimate - up);
  const toUpLeft = Math.abs(estimate - upLeft);
  if (toLeft <= toUp && toLeft <= toUpLeft) return left;
  return toUp <= toUpLeft ? up : upLeft;
}

/** Undoes one scanline's filter in place, given the decoded line above (zeros for the first). */
function unfilterLine(filter, line, above, bytesPerPixel) {
  for (let index = 0; index < line.length; index++) {
    const left = index >= bytesPerPixel ? line[index - bytesPerPixel] : 0;
    const up = above[index];
    const upLeft = index >= bytesPerPixel ? above[index - bytesPerPixel] : 0;
    const predictors = {
      [FILTER.None]: 0,
      [FILTER.Sub]: left,
      [FILTER.Up]: up,
      [FILTER.Average]: Math.floor((left + up) / 2),
      [FILTER.Paeth]: predictPaeth(left, up, upLeft),
    };
    if (!(filter in predictors)) throw new Error(`PNG filter ${filter} is not supported`);
    line[index] = (line[index] + predictors[filter]) & CHANNEL_MAX;
  }
}

/** An 8-bit RGB or RGBA, non-interlaced PNG (what Playwright writes) → RGBA pixels. */
export function decodePng(buffer) {
  if (!buffer.subarray(0, PNG_SIGNATURE.length).equals(PNG_SIGNATURE)) throw new Error('not a PNG');
  const chunks = readChunks(buffer);
  const header = chunks.find(chunk => chunk.type === 'IHDR')?.data;
  if (!header) throw new Error('PNG without a header');
  const width = header.readUInt32BE(0);
  const height = header.readUInt32BE(4);
  const channels = CHANNELS_OF.get(header[9]);
  if (header[8] !== BIT_DEPTH_8 || !channels || header[12] !== 0)
    throw new Error('only 8-bit, non-interlaced RGB or RGBA PNG is supported');
  const data = inflateSync(Buffer.concat(chunks.filter(c => c.type === 'IDAT').map(c => c.data)));
  const stride = width * channels;
  const pixels = new Uint8ClampedArray(width * height * 4);
  let above = new Uint8Array(stride);
  for (let row = 0; row < height; row++) {
    const start = row * (stride + 1);
    const line = Uint8Array.from(data.subarray(start + 1, start + 1 + stride));
    unfilterLine(data[start], line, above, channels);
    for (let column = 0; column < width; column++) {
      const source = column * channels;
      const target = (row * width + column) * 4;
      pixels.set(line.subarray(source, source + 3), target);
      pixels[target + 3] = channels === 4 ? line[source + 3] : CHANNEL_MAX;
    }
    above = line;
  }
  return { width, height, pixels };
}

/** Pixels a range is read from at most: a large picture is sampled evenly. */
const MAX_SAMPLES = 20000;
/** A few stray pixels (an icon's edge, a highlight) do not decide: the 5th and 95th percentile do. */
const DARK_PERCENTILE = 0.05;
const LIGHT_PERCENTILE = 0.95;

/** The dark and the light end of a picture's tones: what a text over it must read against. */
export function findLuminanceRange(image) {
  const pixelCount = image.pixels.length / 4;
  const step = Math.max(1, Math.floor(pixelCount / MAX_SAMPLES));
  const luminances = [];
  for (let pixel = 0; pixel < pixelCount; pixel += step) {
    const offset = pixel * 4;
    luminances.push(
      measureLuminance({
        red: image.pixels[offset],
        green: image.pixels[offset + 1],
        blue: image.pixels[offset + 2],
      })
    );
  }
  luminances.sort((first, second) => first - second);
  const pick = share =>
    luminances[Math.min(luminances.length - 1, Math.floor(share * luminances.length))];
  return { darkest: pick(DARK_PERCENTILE), lightest: pick(LIGHT_PERCENTILE) };
}

/**
 * The contrast of a text against what it lies on: a plain colour, or a picture (a photo under a
 * glass card), where the worse of its darkest and lightest part counts.
 */
export function measureTextContrast(text, backdrop) {
  const textLuminance = measureLuminance(text);
  if ('colour' in backdrop)
    return measureLuminanceContrast(textLuminance, measureLuminance(backdrop.colour));
  return Math.min(
    measureLuminanceContrast(textLuminance, backdrop.darkest),
    measureLuminanceContrast(textLuminance, backdrop.lightest)
  );
}

/** The first status of a page that did not load. */
const FIRST_ERROR_STATUS = 400;
const STATIC_PAGE = /\.html?$/i;

/**
 * Why a page is not what the audit asked for, or null when it is: an error status, or the app
 * itself where a static page (a mockup) was asked — a dev server that took its static files at
 * its start answers a newer mockup with the app's not-found page (run-8: every mockup was a 404).
 */
export function describeServedPage({ path, status, appServed }) {
  if (status !== null && status >= FIRST_ERROR_STATUS) return `${path} answered ${status}`;
  if (STATIC_PAGE.test(path) && appServed)
    return `the preview served the app, not ${path}: its static files are older than the page (rebuild or restart the preview)`;
  return null;
}

/** A page's path without its query, hash or trailing slash: where the browser is, not how it got there. */
function readPagePath(url) {
  const { pathname } = new URL(url);
  return pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
}

/**
 * Whether the browser stayed on the page the audit asked for. A screen behind sign-in sends a
 * visitor to the sign-in page, and a person of another role to their own area (DEF-SEC-04).
 */
export function isRequestedPage(requested, landed) {
  return readPagePath(requested) === readPagePath(landed);
}

const SESSION_STATE = /^([a-z][a-z0-9-]*)\.json$/i;

/** The roles QA signed in: one browser state `<role>.json` each, in a stable order. */
export function listRoleSessions(directory, fileNames) {
  return fileNames
    .map(name => SESSION_STATE.exec(name))
    .filter(match => match !== null)
    .map(match => ({ role: match[1], file: join(directory, match[0]) }))
    .sort((first, second) => first.role.localeCompare(second.role));
}

/** Why a screen could not be photographed as itself: where the browser went instead. */
export function describeRedirect({ path, landed, roles }) {
  const where = `${path} opened ${readPagePath(landed)} instead`;
  if (roles.length)
    return `${where}, for a visitor and for each role signed in (${roles.join(', ')})`;
  return `${where}: the screen needs a signed-in role, and QA saved no role session (qa/sessions, skill qa-e2e-playwright → Role sessions)`;
}
