// The same as the product's core/media/plan-first-step.util.ts (run-8 BUG-38): the owner's photo on the brand
// card is sent as the product will send hers. Only the imports differ; tools/photo-encoder-parity.test.mjs
// keeps the rest identical.
import type { CompressionStep, PhotoSettings } from '@shared/models/photo.model';

/** The first try: the best quality, the picture fitted into the longest side allowed. */
export function planFirstStep(
  width: number,
  height: number,
  settings: PhotoSettings
): CompressionStep {
  const longest = Math.max(width, height);
  return { quality: settings.quality.start, scale: Math.min(1, settings.maxSidePx / longest) };
}
