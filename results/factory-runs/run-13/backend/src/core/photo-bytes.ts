// Judging the bytes of an uploaded photo by their content, and removing the metadata they carry
// (DEF-ACC-11, DEF-IMG-01): the type is what the first bytes say, never what the request calls it;
// EXIF, XMP and the other metadata of the container are left out, the picture itself is not touched.
import { PRODUCT_CONFIG } from './product.config.ts';
import { RuleViolation } from './errors.ts';

export enum ImageType {
  Jpeg = 'image/jpeg',
  Png = 'image/png',
  Webp = 'image/webp',
}

/** The field a refused photo is reported at. */
const PHOTO_FIELD = 'photo';
const NOT_A_PHOTO = 'The file must be a JPG, PNG or WebP picture.';

const JPEG_SIGNATURE = Buffer.from('ffd8ff', 'hex');
const PNG_SIGNATURE = Buffer.from('89504e470d0a1a0a', 'hex');
const RIFF = 'RIFF';
const WEBP = 'WEBP';

/** What the stripping is judged by: `undefined` is a file whose structure is not that of its type. */
type Stripped = Buffer | undefined;

// ---------------------------------------------------------------- JPEG: segments

const MARKER_PREFIX = 0xff;
const JPEG_START_OF_SCAN = 0xda;
const JPEG_END_OF_IMAGE = Buffer.from('ffd9', 'hex');
const JPEG_COMMENT = 0xfe;
const JPEG_FIRST_APP_WITH_METADATA = 0xe1; // APP1: EXIF and XMP; APP0 is the JFIF header
const JPEG_LAST_APP = 0xef;
const JPEG_ICC_PROFILE = 0xe2; // APP2: the colours of the picture
const JPEG_ADOBE_TRANSFORM = 0xee; // APP14: how the colours are stored
const JPEG_SEGMENT_HEADER_BYTES = 4; // the marker and the length that counts itself
const JPEG_SIZE_FIELD_BYTES = 2;
const JPEG_START_BYTES = 2; // the marker that starts the image

/** APP1…APP15 but the profile and the colour transform, and comments: where metadata lives. */
const isJpegMetadata = (marker: number): boolean =>
  marker === JPEG_COMMENT ||
  (marker >= JPEG_FIRST_APP_WITH_METADATA &&
    marker <= JPEG_LAST_APP &&
    marker !== JPEG_ICC_PROFILE &&
    marker !== JPEG_ADOBE_TRANSFORM);

/** The scan is not touched; what follows the end of the image is not part of it. */
function takeJpegScan(bytes: Buffer, start: number, scanStart: number): Stripped {
  const endOfImage = bytes.indexOf(JPEG_END_OF_IMAGE, scanStart);
  return endOfImage < 0 ? undefined : bytes.subarray(start, endOfImage + JPEG_END_OF_IMAGE.length);
}

function stripJpeg(bytes: Buffer): Stripped {
  const kept: Buffer[] = [bytes.subarray(0, JPEG_START_BYTES)];
  let offset = JPEG_START_BYTES;
  while (offset + JPEG_SEGMENT_HEADER_BYTES <= bytes.length) {
    if (bytes[offset] !== MARKER_PREFIX) return undefined;
    const marker = bytes.readUInt8(offset + 1);
    const end = offset + JPEG_SIZE_FIELD_BYTES + bytes.readUInt16BE(offset + JPEG_SIZE_FIELD_BYTES);
    if (end > bytes.length || end < offset + JPEG_SEGMENT_HEADER_BYTES) return undefined;
    if (marker === JPEG_START_OF_SCAN) {
      const scan = takeJpegScan(bytes, offset, end);
      return scan && Buffer.concat([...kept, scan]);
    }
    if (!isJpegMetadata(marker)) kept.push(bytes.subarray(offset, end));
    offset = end;
  }
  return undefined;
}

// ---------------------------------------------------------------- PNG: chunks

const PNG_LENGTH_BYTES = 4;
const PNG_TYPE_BYTES = 4;
const PNG_CRC_BYTES = 4;
const PNG_METADATA_CHUNKS: ReadonlySet<string> = new Set(['eXIf', 'tEXt', 'zTXt', 'iTXt', 'tIME']);
const PNG_FIRST_CHUNK = 'IHDR';
const PNG_LAST_CHUNK = 'IEND';

function stripPng(bytes: Buffer): Stripped {
  const kept: Buffer[] = [bytes.subarray(0, PNG_SIGNATURE.length)];
  let offset = PNG_SIGNATURE.length;
  let first = true;
  while (offset + PNG_LENGTH_BYTES + PNG_TYPE_BYTES + PNG_CRC_BYTES <= bytes.length) {
    const typeStart = offset + PNG_LENGTH_BYTES;
    const type = bytes.toString('latin1', typeStart, typeStart + PNG_TYPE_BYTES);
    const end = typeStart + PNG_TYPE_BYTES + bytes.readUInt32BE(offset) + PNG_CRC_BYTES;
    if (end > bytes.length || first !== (type === PNG_FIRST_CHUNK)) return undefined;
    first = false;
    if (!PNG_METADATA_CHUNKS.has(type)) kept.push(bytes.subarray(offset, end));
    if (type === PNG_LAST_CHUNK) return Buffer.concat(kept);
    offset = end;
  }
  return undefined;
}

// ---------------------------------------------------------------- WebP: RIFF chunks

const RIFF_NAME_BYTES = 4; // 'RIFF' and the name of a chunk
const RIFF_SIZE_BYTES = 4;
const RIFF_PREFIX_BYTES = RIFF_NAME_BYTES + RIFF_SIZE_BYTES; // what the declared size does not count
const WEBP_TAG_BYTES = 4; // 'WEBP', counted by the declared size
const RIFF_HEADER_BYTES = RIFF_PREFIX_BYTES + WEBP_TAG_BYTES;
const WEBP_PICTURE_CHUNKS: ReadonlySet<string> = new Set(['VP8 ', 'VP8L', 'VP8X']);
const WEBP_METADATA_CHUNKS: ReadonlySet<string> = new Set(['EXIF', 'XMP ']);
const WEBP_EXTENDED_HEADER = 'VP8X';
const WEBP_FLAG_EXIF = 0b1000;
const WEBP_FLAG_XMP = 0b100;

/** A chunk of an odd size is followed by one byte of padding. */
const computePaddedSize = (size: number): number => size + (size % 2);

/** The extended header says which metadata the file has: it says none after the stripping. */
function clearMetadataFlags(chunk: Buffer): Buffer {
  const copy = Buffer.from(chunk);
  const flagsAt = RIFF_PREFIX_BYTES;
  if (copy.length > flagsAt)
    copy[flagsAt] = (copy[flagsAt] ?? 0) & ~(WEBP_FLAG_EXIF | WEBP_FLAG_XMP);
  return copy;
}

function stripWebp(bytes: Buffer): Stripped {
  const declared = RIFF_PREFIX_BYTES + bytes.readUInt32LE(RIFF_NAME_BYTES);
  if (declared > bytes.length) return undefined;
  const kept: Buffer[] = [];
  let offset = RIFF_HEADER_BYTES;
  while (offset + RIFF_PREFIX_BYTES <= declared) {
    const name = bytes.toString('latin1', offset, offset + RIFF_NAME_BYTES);
    const size = bytes.readUInt32LE(offset + RIFF_NAME_BYTES);
    const end = offset + RIFF_PREFIX_BYTES + computePaddedSize(size);
    if (end > declared || (!kept.length && !WEBP_PICTURE_CHUNKS.has(name))) return undefined;
    const chunk = bytes.subarray(offset, end);
    if (!WEBP_METADATA_CHUNKS.has(name))
      kept.push(name === WEBP_EXTENDED_HEADER ? clearMetadataFlags(chunk) : chunk);
    offset = end;
  }
  if (offset !== declared) return undefined;
  const body = Buffer.concat(kept);
  const header = Buffer.alloc(RIFF_HEADER_BYTES);
  header.write(RIFF, 'latin1');
  header.writeUInt32LE(WEBP_TAG_BYTES + body.length, RIFF_NAME_BYTES);
  header.write(WEBP, RIFF_PREFIX_BYTES, 'latin1');
  return Buffer.concat([header, body]);
}

// ---------------------------------------------------------------- judging

/** What the first bytes say the file is; `undefined` for anything else. */
export function detectImageType(bytes: Buffer): ImageType | undefined {
  if (bytes.subarray(0, JPEG_SIGNATURE.length).equals(JPEG_SIGNATURE)) return ImageType.Jpeg;
  if (bytes.subarray(0, PNG_SIGNATURE.length).equals(PNG_SIGNATURE)) return ImageType.Png;
  const isRiff = bytes.toString('latin1', 0, RIFF.length) === RIFF;
  const isWebp = bytes.toString('latin1', RIFF_PREFIX_BYTES, RIFF_HEADER_BYTES) === WEBP;
  return isRiff && isWebp ? ImageType.Webp : undefined;
}

const STRIPPERS: Record<ImageType, (bytes: Buffer) => Stripped> = {
  [ImageType.Jpeg]: stripJpeg,
  [ImageType.Png]: stripPng,
  [ImageType.Webp]: stripWebp,
};

/** A photo as it is kept: of an accepted type, without metadata. */
export interface CleanPhoto {
  readonly type: ImageType;
  readonly bytes: Buffer;
}

const createRefusal = (): RuleViolation =>
  new RuleViolation(NOT_A_PHOTO, undefined, [{ field: PHOTO_FIELD, message: NOT_A_PHOTO }]);

/** The photo the bytes make, or a 422 at the field `photo`: not of `photos.formats` by its content, or broken. */
export function createCleanPhoto(bytes: Buffer | undefined): CleanPhoto {
  const type = bytes ? detectImageType(bytes) : undefined;
  const allowed = (PRODUCT_CONFIG.photos.formats as readonly string[]).includes(type ?? '');
  const cleaned = bytes && type && allowed ? STRIPPERS[type](bytes) : undefined;
  if (!type || !cleaned) throw createRefusal();
  return { type, bytes: cleaned };
}
