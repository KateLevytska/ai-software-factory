import type { PhotoSignature } from '../models/photo-signature.model';

/** How many first bytes of a file tell its type: the longest mark ends here (WebP's `WEBP` at bytes 8–11). */
export const PHOTO_HEADER_BYTES = 12;

/** A byte is written as two hex digits. */
export const HEX_RADIX = 16;
export const HEX_DIGITS_PER_BYTE = 2;

/** The file signatures of the types of `photos.formats`: JPEG, PNG and WebP (a RIFF file holding `WEBP`). */
export const PHOTO_SIGNATURES: readonly PhotoSignature[] = [
  { type: 'image/jpeg', marks: [{ offset: 0, hex: 'ffd8ff' }] },
  { type: 'image/png', marks: [{ offset: 0, hex: '89504e470d0a1a0a' }] },
  {
    type: 'image/webp',
    marks: [
      { offset: 0, hex: '52494646' },
      { offset: 8, hex: '57454250' },
    ],
  },
];
