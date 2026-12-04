import { afterEach, describe, it, expect, vi } from 'vitest';
import { encodePhotoForUpload } from './encode-photo-for-upload.util';
import type { PhotoSettings } from '@shared/models/photo.model';

const SETTINGS: PhotoSettings = {
  outputFormat: 'image/webp',
  maxSidePx: 1920,
  targetBytes: 204_800,
  quality: { start: 1, floor: 0.75, step: 0.05 },
  downscaleStep: 0.85,
  minScale: 0.1,
};
const PHOTO = { width: 4000, height: 3000 };

/** A browser whose encoder writes `bytesOf(quality, pixels)` bytes; it records every try. */
function installEncoder(bytesOf: (quality: number, pixels: number) => number, type = 'image/webp') {
  const tries: { quality: number; width: number }[] = [];
  vi.stubGlobal('createImageBitmap', async () => ({ ...PHOTO, close: () => undefined }));
  vi.spyOn(document, 'createElement').mockImplementation(() => {
    const canvas = {
      width: 0,
      height: 0,
      getContext: () => ({ drawImage: () => undefined }),
      toBlob: (done: (blob: Blob) => void, _type: string, quality: number) => {
        tries.push({ quality, width: canvas.width });
        done(new Blob([new Uint8Array(bytesOf(quality, canvas.width * canvas.height))], { type }));
      },
    };
    return canvas as unknown as HTMLCanvasElement;
  });
  return tries;
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('encodePhotoForUpload', () => {
  it('sends the best quality that fits the target, fitted into the longest side', async () => {
    const tries = installEncoder(quality => (quality > 0.85 ? 300_000 : 150_000));
    const photo = await encodePhotoForUpload(new Blob(['x'.repeat(5_000_000)]), SETTINGS);
    expect(photo.size).toBe(150_000);
    expect(photo.type).toBe('image/webp');
    expect(tries.map(entry => entry.quality)).toEqual([1, 0.95, 0.9, 0.85]);
    expect(tries[0]?.width).toBe(1920);
  });

  it('below the quality floor it makes the picture smaller, never worse', async () => {
    const tries = installEncoder((_quality, pixels) => pixels / 4);
    const photo = await encodePhotoForUpload(new Blob(['x'.repeat(5_000_000)]), SETTINGS);
    expect(photo.size).toBeLessThanOrEqual(SETTINGS.targetBytes);
    expect(Math.min(...tries.map(entry => entry.quality))).toBe(SETTINGS.quality.floor);
  });

  it('keeps the original when the browser cannot encode the format', async () => {
    installEncoder(() => 100, 'image/png');
    const original = new Blob(['photo']);
    expect(await encodePhotoForUpload(original, SETTINGS)).toBe(original);
  });
});
