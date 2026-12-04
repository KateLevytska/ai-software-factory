import type { CompressionStep, PhotoSettings } from './photo-settings.model';

/** The first try: the best quality, the picture fitted into the longest side allowed. */
export function planFirstStep(
  width: number,
  height: number,
  settings: PhotoSettings
): CompressionStep {
  const longest = Math.max(width, height);
  return { quality: settings.quality.start, scale: Math.min(1, settings.maxSidePx / longest) };
}
