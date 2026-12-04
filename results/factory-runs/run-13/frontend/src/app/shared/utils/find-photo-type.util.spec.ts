import { describe, it, expect } from 'vitest';
import { findPhotoType } from './find-photo-type.util';

const JPEG_BYTES = [0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10];
const PNG_BYTES = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00];
const GIF_BYTES = Array.from('GIF89a', letter => letter.charCodeAt(0));
/** `RIFF`, a size, then `WEBP`: what a WebP file starts with. */
const WEBP_BYTES = [...Array.from('RIFF', letter => letter.charCodeAt(0)), 1, 2, 3, 4].concat(
  Array.from('WEBP', letter => letter.charCodeAt(0))
);
const WAVE_BYTES = [...Array.from('RIFF', letter => letter.charCodeAt(0)), 1, 2, 3, 4].concat(
  Array.from('WAVE', letter => letter.charCodeAt(0))
);

const buildBlob = (bytes: number[]) => new Blob([new Uint8Array(bytes)]);

describe('findPhotoType', () => {
  it('F-34 AC-2: tells JPEG, PNG and WebP by their first bytes', async () => {
    expect(await findPhotoType(buildBlob(JPEG_BYTES))).toBe('image/jpeg');
    expect(await findPhotoType(buildBlob(PNG_BYTES))).toBe('image/png');
    expect(await findPhotoType(buildBlob(WEBP_BYTES))).toBe('image/webp');
  });

  it('F-34 AC-2: judges by the content, not by the name or the type the file dialog gave', async () => {
    const jpegWithOddName = new File([new Uint8Array(JPEG_BYTES)], 'lobby.dat', { type: '' });
    const gifCalledPng = new File([new Uint8Array(GIF_BYTES)], 'lobby.png', { type: 'image/png' });

    expect(await findPhotoType(jpegWithOddName)).toBe('image/jpeg');
    expect(await findPhotoType(gifCalledPng)).toBeNull();
  });

  it('F-34 AC-2: a RIFF file that is not WebP, a text and an empty file are no photo', async () => {
    expect(await findPhotoType(buildBlob(WAVE_BYTES))).toBeNull();
    expect(await findPhotoType(new Blob(['just words']))).toBeNull();
    expect(await findPhotoType(new Blob([]))).toBeNull();
  });
});
