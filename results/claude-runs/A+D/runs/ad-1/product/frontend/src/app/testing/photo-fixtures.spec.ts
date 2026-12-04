import { describe, it, expect, vi, afterEach } from 'vitest';
import { replacePhotoEncoding } from './photo-fixtures';

describe('replacePhotoEncoding', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('makes every canvas give back the compressed photo', async () => {
    const compressed = new Blob(['webp'], { type: 'image/webp' });
    replacePhotoEncoding(compressed);
    const canvas = document.createElement('canvas');
    const blob = await new Promise(done => canvas.toBlob(done));
    expect(blob).toBe(compressed);
  });
});
