import { LOGO_COLOURS } from '@shared/config/console.config';

const HEX_IN_SVG = /(?:fill|stroke|stop-color)\s*[:=]\s*["']?\s*(#[0-9a-f]{3,6})\b/gi;
const HEX_DIGITS = 16;
const SHORT_HEX = 4;
const CHANNELS = 4;
/** The alpha of a pixel follows its red, green and blue. */
const ALPHA_OFFSET = 3;
const CHANNEL_SHIFT = { red: 16, green: 8 } as const;
const BYTE = 0xff;

/** #abc → #aabbcc, lower case. */
function normalizeHex(hex: string): string {
  const value = hex.toLowerCase();
  return value.length === SHORT_HEX
    ? `#${[...value.slice(1)].map(digit => digit + digit).join('')}`
    : value;
}

const toRgb = (hex: string): [number, number, number] => {
  const value = Number.parseInt(hex.slice(1), HEX_DIGITS);
  return [(value >> CHANNEL_SHIFT.red) & BYTE, (value >> CHANNEL_SHIFT.green) & BYTE, value & BYTE];
};

const toHex = (red: number, green: number, blue: number): string =>
  `#${[red, green, blue].map(channel => channel.toString(HEX_DIGITS).padStart(2, '0')).join('')}`;

/** White and black are a logo's background or outline, not its colours. */
function isBackground([red, green, blue]: readonly number[]): boolean {
  const channels = [red ?? 0, green ?? 0, blue ?? 0];
  return (
    channels.every(channel => channel >= LOGO_COLOURS.lightChannel) ||
    channels.every(channel => channel <= LOGO_COLOURS.darkChannel)
  );
}

const distance = (one: string, other: string): number => {
  const [first, second] = [toRgb(one), toRgb(other)];
  return first.reduce((sum, channel, index) => sum + Math.abs(channel - (second[index] ?? 0)), 0);
};

/** The colours in order, without shades too near an earlier one, at most `LOGO_COLOURS.max`. */
function keepDistinct(colours: readonly string[]): string[] {
  const kept: string[] = [];
  for (const colour of colours)
    if (kept.every(other => distance(colour, other) >= LOGO_COLOURS.sameColourDistance))
      kept.push(colour);
  return kept.slice(0, LOGO_COLOURS.max);
}

/** The colours an SVG logo paints with, the most used first, without white and black. */
export function readSvgColours(svg: string): string[] {
  const counts = new Map<string, number>();
  for (const match of svg.matchAll(HEX_IN_SVG)) {
    const colour = normalizeHex(match[1] ?? '');
    if (!isBackground(toRgb(colour))) counts.set(colour, (counts.get(colour) ?? 0) + 1);
  }
  return keepDistinct(
    [...counts].sort((one, other) => other[1] - one[1]).map(([colour]) => colour)
  );
}

/** The dominant colours of a raster logo's pixels (RGBA), the most common first. */
export function findDominantColours(pixels: Uint8ClampedArray): string[] {
  const step = 1 << LOGO_COLOURS.bucketBits;
  const buckets = new Map<string, { count: number; sum: [number, number, number] }>();
  for (let index = 0; index < pixels.length; index += CHANNELS) {
    const pixel = [pixels[index] ?? 0, pixels[index + 1] ?? 0, pixels[index + 2] ?? 0];
    if ((pixels[index + ALPHA_OFFSET] ?? 0) < LOGO_COLOURS.minAlpha || isBackground(pixel))
      continue;
    const key = pixel.map(channel => Math.floor(channel / step)).join(',');
    const bucket = buckets.get(key) ?? { count: 0, sum: [0, 0, 0] };
    bucket.count += 1;
    pixel.forEach((channel, channelIndex) => (bucket.sum[channelIndex] += channel));
    buckets.set(key, bucket);
  }
  const ranked = [...buckets.values()].sort((one, other) => other.count - one.count);
  return keepDistinct(
    ranked.map(({ count, sum }) =>
      toHex(...(sum.map(total => Math.round(total / count)) as [number, number, number]))
    )
  );
}

/** The shapes of a traced SVG: many mean gradients or photo effects, traced roughly. */
export const countSvgPaths = (svg: string): number => (svg.match(/<path\b/g) ?? []).length;
