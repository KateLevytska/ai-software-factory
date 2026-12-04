import { afterEach, describe, it, expect, vi } from 'vitest';
import { encodePhotoForUpload } from '@core/media/encode-photo-for-upload.util';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { installPhotoEncoder } from './install-photo-encoder';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('installPhotoEncoder', () => {
  it('makes the browser encode every photo as the given bytes of the given type, and leaves other elements alone', async () => {
    installPhotoEncoder(1234);
    const photo = await encodePhotoForUpload(
      new Blob([new Uint8Array(5000)]),
      PRODUCT_CONFIG.photos
    );
    expect(photo.size).toBe(1234);
    expect(photo.type).toBe('image/webp');
    expect(document.createElement('div')).toBeInstanceOf(HTMLDivElement);
  });
});
