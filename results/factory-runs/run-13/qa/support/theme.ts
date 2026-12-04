const HEX_RADIX = 16;
const HEX_COLOUR = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i;

/** A brand colour `#rrggbb` as the browser reports a computed colour: `rgb(r, g, b)`. */
export function convertHexToRgb(hex: string): string {
  const match = HEX_COLOUR.exec(hex);
  if (!match) throw new Error(`Not a #rrggbb colour: ${hex}`);
  const [red, green, blue] = [match[1], match[2], match[3]].map(part =>
    parseInt(part ?? '', HEX_RADIX)
  );
  return `rgb(${red}, ${green}, ${blue})`;
}

const RGB_CHANNELS = /^rgba?\((\d+),\s*(\d+),\s*(\d+)/;
const CHANNEL_MAX = 255;
const LINEAR_THRESHOLD = 0.03928;
const LINEAR_OFFSET = 0.055;
const LINEAR_SLOPE = 1.055;
const LINEAR_GAMMA = 2.4;
const LINEAR_DIVISOR = 12.92;
const RED_WEIGHT = 0.2126;
const GREEN_WEIGHT = 0.7152;
const BLUE_WEIGHT = 0.0722;
const LUMA_FLARE = 0.05;
/** The share of the scrim colour a scrim chip lays over the photo (the design's `scrim-chip`: the scrim at 70%). */
const SCRIM_CHIP_SHARE = 0.7;

/** WCAG 2.2 AA for text (DEF-A11Y-01). */
export const MIN_TEXT_CONTRAST = 4.5;

function parseChannels(colour: string): number[] {
  const hex = HEX_COLOUR.exec(colour.trim());
  if (hex) return [hex[1], hex[2], hex[3]].map(part => parseInt(part ?? '', HEX_RADIX));
  const rgb = RGB_CHANNELS.exec(colour.trim());
  if (!rgb) throw new Error(`Not a #rrggbb or rgb() colour: ${colour}`);
  return [rgb[1], rgb[2], rgb[3]].map(part => Number(part));
}

function readLuminance(channels: number[]): number {
  const [red = 0, green = 0, blue = 0] = channels.map(channel => {
    const share = channel / CHANNEL_MAX;
    return share <= LINEAR_THRESHOLD
      ? share / LINEAR_DIVISOR
      : ((share + LINEAR_OFFSET) / LINEAR_SLOPE) ** LINEAR_GAMMA;
  });
  return RED_WEIGHT * red + GREEN_WEIGHT * green + BLUE_WEIGHT * blue;
}

/**
 * The contrast ratio of a text colour on a scrim chip over the lightest photo: the chip's background is the
 * scrim token at 70% over white, the worst case (the scrim token is a hex, the text colour a computed `rgb()`).
 */
export function measureScrimChipContrast(textColour: string, scrimToken: string): number {
  const scrim = parseChannels(scrimToken);
  const background = scrim.map(
    channel => channel * SCRIM_CHIP_SHARE + CHANNEL_MAX * (1 - SCRIM_CHIP_SHARE)
  );
  return measureRatio(readLuminance(parseChannels(textColour)), readLuminance(background));
}

function measureRatio(first: number, second: number): number {
  const [light, dark] = [first, second].sort((left, right) => right - left);
  return ((light ?? 0) + LUMA_FLARE) / ((dark ?? 0) + LUMA_FLARE);
}

/** The WCAG contrast ratio of a text colour on a background, both `#rrggbb` or computed `rgb()`. */
export function measureContrast(textColour: string, backgroundColour: string): number {
  return measureRatio(
    readLuminance(parseChannels(textColour)),
    readLuminance(parseChannels(backgroundColour))
  );
}
