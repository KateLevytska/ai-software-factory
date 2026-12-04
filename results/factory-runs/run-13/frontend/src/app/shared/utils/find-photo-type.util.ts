import {
  HEX_DIGITS_PER_BYTE,
  HEX_RADIX,
  PHOTO_HEADER_BYTES,
  PHOTO_SIGNATURES,
} from '../config/photo-signature.config';

function toHex(byte: number): string {
  return byte.toString(HEX_RADIX).padStart(HEX_DIGITS_PER_BYTE, '0');
}

/**
 * The type of a picture by what its file holds (DEF-IMG-01): `image/jpeg`, `image/png` or
 * `image/webp` from its first bytes, never from its name or the type the file dialog guessed
 * (a JPEG called `lobby.jfif` or `lobby.dat` is still a JPEG). Null for any other content.
 */
export const findPhotoType = async (file: Blob): Promise<string | null> => {
  const buffer = await file.slice(0, PHOTO_HEADER_BYTES).arrayBuffer();
  const header = Array.from(new Uint8Array(buffer), toHex).join('');
  const found = PHOTO_SIGNATURES.find(signature =>
    signature.marks.every(mark => header.startsWith(mark.hex, mark.offset * HEX_DIGITS_PER_BYTE))
  );
  return found?.type ?? null;
};
