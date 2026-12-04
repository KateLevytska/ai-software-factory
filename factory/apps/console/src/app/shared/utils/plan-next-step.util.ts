// The same as the product's core/media/plan-next-step.util.ts (run-8 BUG-38): the owner's photo on the brand
// card is sent as the product will send hers. Only the imports differ; tools/photo-encoder-parity.test.mjs
// keeps the rest identical.
import { QUALITY_DECIMALS } from '@shared/config/console.config';
import type { CompressionStep, PhotoSettings } from '@shared/models/photo.model';

const roundQuality = (quality: number): number =>
  Math.round(quality * QUALITY_DECIMALS) / QUALITY_DECIMALS;

/**
 * The next try after the picture came out larger than the target: a lower quality down to the
 * floor, then fewer pixels at the floor's quality — never a worse quality (DEF-IMG-01). Null when
 * the picture is already as small as it may get.
 */
export function planNextStep(
  step: CompressionStep,
  settings: PhotoSettings
): CompressionStep | null {
  const lower = roundQuality(step.quality - settings.quality.step);
  if (lower >= settings.quality.floor) return { ...step, quality: lower };
  const scale = step.scale * settings.downscaleStep;
  return scale >= settings.minScale ? { quality: settings.quality.floor, scale } : null;
}
