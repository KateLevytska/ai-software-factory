import { imagedataToSVG } from 'imagetracerjs';
import { LOGO_TRACE } from '@shared/config/console.config';
import { countSvgPaths, findDominantColours, readSvgColours } from './logo-colours.util';

const SVG_TYPE = 'image/svg+xml';
const TRACED_NAME = 'logo.svg';

/** A logo of the person's own, ready for the brand: an SVG, its colours, and how it was made. */
export interface LogoAnalysis {
  /** The SVG the product uses: hers, or traced from her picture. */
  readonly file: File;
  /** Its colours, the most used first (white, black and repeats left out). */
  readonly colours: readonly string[];
  /** A raster picture traced into an SVG. */
  readonly traced: boolean;
  /** Traced with many shapes (gradients, photo effects): it may be rough. */
  readonly rough: boolean;
}

/** The picture's pixels at the size it is traced at. */
async function readPixels(file: File): Promise<ImageData> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, LOGO_TRACE.maxSidePx / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext('2d');
  context?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return context?.getImageData(0, 0, canvas.width, canvas.height) ?? new ImageData(1, 1);
}

/**
 * A logo the person uploads (run-8 BUG-38): an SVG stays as it is; a PNG or JPG is traced into an
 * SVG in the browser (imagetracerjs, no agent, no cost), shown beside the original for her tick.
 */
export async function analyseLogo(file: File): Promise<LogoAnalysis> {
  if (file.type === SVG_TYPE) {
    return { file, colours: readSvgColours(await file.text()), traced: false, rough: false };
  }
  const pixels = await readPixels(file);
  const svg = imagedataToSVG(pixels, LOGO_TRACE.options);
  return {
    file: new File([svg], TRACED_NAME, { type: SVG_TYPE }),
    colours: findDominantColours(pixels.data),
    traced: true,
    rough: countSvgPaths(svg) > LOGO_TRACE.roughPaths,
  };
}
