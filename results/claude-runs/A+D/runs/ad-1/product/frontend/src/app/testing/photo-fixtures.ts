// The browser's picture encoding replaced for the specs that send a photo (FE-TEST-06).
import { vi } from 'vitest';
import { HttpTestingController, TestRequest } from '@angular/common/http/testing';
import { PRODUCT_CONFIG } from '@core/config/product.config';

/** Every photo decodes to a picture of the largest side and encodes to `compressed`. */
export function replacePhotoEncoding(compressed: Blob): void {
  const side = PRODUCT_CONFIG.photos.maxSidePx;
  vi.stubGlobal('createImageBitmap', async () => ({
    width: side,
    height: side,
    close: () => undefined,
  }));
  const canvas = document.createElement('canvas');
  Object.assign(canvas, {
    getContext: () => ({ drawImage: () => undefined }),
    toBlob: (done: (blob: Blob) => void) => done(compressed),
  });
  vi.spyOn(document, 'createElement').mockReturnValue(canvas);
}

/** The request to `url` once the photo's encoding let it go. */
export function waitForRequest(http: HttpTestingController, url: string): Promise<TestRequest> {
  return vi.waitFor(() => {
    const [found] = http.match(url);
    if (!found) throw new Error(`no request to ${url} yet`);
    return found;
  });
}
