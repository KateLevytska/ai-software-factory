import { vi } from 'vitest';

const SAMPLE_SIDE_PX = 100;

/**
 * A browser whose image decoder and canvas encoder work for a test: every photo is a square of
 * `SAMPLE_SIDE_PX` that the encoder writes as `bytes` bytes of `type`. Other elements are made as the
 * browser makes them. The test restores the browser with `vi.unstubAllGlobals()` and `vi.restoreAllMocks()`.
 */
export function installPhotoEncoder(bytes: number, type = 'image/webp'): void {
  vi.stubGlobal('createImageBitmap', async () => ({
    width: SAMPLE_SIDE_PX,
    height: SAMPLE_SIDE_PX,
    close: () => undefined,
  }));
  const makeElement = document.createElement.bind(document);
  vi.spyOn(document, 'createElement').mockImplementation(((tag: string) =>
    tag === 'canvas'
      ? ({
          getContext: () => ({ drawImage: () => undefined }),
          toBlob: (done: (blob: Blob) => void) => done(new Blob([new Uint8Array(bytes)], { type })),
        } as unknown as HTMLCanvasElement)
      : makeElement(tag)) as typeof document.createElement);
}
