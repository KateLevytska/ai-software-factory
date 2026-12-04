// The same as the product's core/media/encode-photo-for-upload.util.ts (run-8 BUG-38): the owner's photo on the brand
// card is sent as the product will send hers. Only the imports differ; tools/photo-encoder-parity.test.mjs
// keeps the rest identical.
import type { CompressionStep, PhotoSettings } from '@shared/models/photo.model';
import { planFirstStep } from './plan-first-step.util';
import { planNextStep } from './plan-next-step.util';

function encode(image: ImageBitmap, step: CompressionStep, type: string): Promise<Blob | null> {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(image.width * step.scale));
  canvas.height = Math.max(1, Math.round(image.height * step.scale));
  canvas.getContext('2d')?.drawImage(image, 0, 0, canvas.width, canvas.height);
  return new Promise(done => canvas.toBlob(done, type, step.quality));
}

/**
 * A photo as the product sends it: WebP of the best quality that fits the target size (200 KB),
 * at most the longest side allowed. The browser's own encoder does the work; a browser that cannot
 * encode the format returns the original file, and the server's limit decides.
 */
export async function encodePhotoForUpload(file: Blob, settings: PhotoSettings): Promise<Blob> {
  const image = await createImageBitmap(file);
  let step: CompressionStep | null = planFirstStep(image.width, image.height, settings);
  let smallest: Blob = file;
  while (step) {
    const blob = await encode(image, step, settings.outputFormat);
    if (!blob || blob.type !== settings.outputFormat) break;
    if (blob.size < smallest.size) smallest = blob;
    if (blob.size <= settings.targetBytes) break;
    step = planNextStep(step, settings);
  }
  image.close();
  return smallest;
}
