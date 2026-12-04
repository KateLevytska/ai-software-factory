// A photo's type read from its bytes, never from what the client says, and its metadata (EXIF:
// the place, the camera, the time) removed before it is kept (DEF-IMG-01, DEF-ACC-11).

enum ImageType {
  Jpeg = 'image/jpeg',
  Png = 'image/png',
  Webp = 'image/webp',
}

/** The file extension a stored photo gets. */
export const IMAGE_EXTENSIONS: Readonly<Record<ImageType, string>> = {
  [ImageType.Jpeg]: 'jpg',
  [ImageType.Png]: 'png',
  [ImageType.Webp]: 'webp',
};

const JPEG_START = Buffer.from('ffd8ff', 'hex');
const PNG_START = Buffer.from('89504e470d0a1a0a', 'hex');
const RIFF = 'RIFF';
const WEBP = 'WEBP';
const WEBP_TAG_OFFSET = 8;
const FOURCC_LENGTH = 4;

const hasPrefix = (data: Buffer, bytes: Buffer): boolean =>
  data.subarray(0, bytes.length).equals(bytes);

/** The photo's type by its first bytes; null when it is none of the accepted ones. */
export function detectImageType(data: Buffer): ImageType | null {
  if (hasPrefix(data, JPEG_START)) return ImageType.Jpeg;
  if (hasPrefix(data, PNG_START)) return ImageType.Png;
  const isRiff = data.toString('latin1', 0, FOURCC_LENGTH) === RIFF;
  const tag = data.toString('latin1', WEBP_TAG_OFFSET, WEBP_TAG_OFFSET + FOURCC_LENGTH);
  return isRiff && tag === WEBP ? ImageType.Webp : null;
}

const JPEG_MARKER = 0xff;
const JPEG_APP1 = 0xe1;
const JPEG_START_OF_SCAN = 0xda;
const JPEG_SEGMENTS_FROM = 2;
const JPEG_SIZE_OFFSET = 2;

/** JPEG without its APP1 segments (EXIF, XMP); the picture data after the scan starts is kept. */
function stripJpeg(data: Buffer): Buffer {
  const kept: Buffer[] = [data.subarray(0, JPEG_SEGMENTS_FROM)];
  let at = JPEG_SEGMENTS_FROM;
  while (at + JPEG_SIZE_OFFSET + 1 < data.length && data[at] === JPEG_MARKER) {
    const marker = data[at + 1];
    if (marker === JPEG_START_OF_SCAN) break;
    const end = at + JPEG_SIZE_OFFSET + data.readUInt16BE(at + JPEG_SIZE_OFFSET);
    if (marker !== JPEG_APP1) kept.push(data.subarray(at, end));
    at = end;
  }
  kept.push(data.subarray(at));
  return Buffer.concat(kept);
}

const PNG_SIGNATURE_BYTES = 8;
const PNG_CHUNK_OVERHEAD = 12;
const PNG_EXIF = 'eXIf';

/** PNG without its eXIf chunk. */
function stripPng(data: Buffer): Buffer {
  const kept: Buffer[] = [data.subarray(0, PNG_SIGNATURE_BYTES)];
  let at = PNG_SIGNATURE_BYTES;
  while (at + PNG_CHUNK_OVERHEAD <= data.length) {
    const end = at + PNG_CHUNK_OVERHEAD + data.readUInt32BE(at);
    const type = data.toString('latin1', at + FOURCC_LENGTH, at + FOURCC_LENGTH * 2);
    if (type !== PNG_EXIF) kept.push(data.subarray(at, end));
    at = end;
  }
  return Buffer.concat(kept);
}

const RIFF_HEADER_LENGTH = 12;
const RIFF_CHUNK_HEADER = 8;
const WEBP_EXIF = 'EXIF';
const WEBP_EXTENDED = 'VP8X';
const VP8X_EXIF_FLAG = 0x08;
const RIFF_SIZE_OFFSET = 4;

/** WebP without its EXIF chunk, its sizes and its "has EXIF" flag set again. */
function stripWebp(data: Buffer): Buffer {
  const chunks: Buffer[] = [];
  let at = RIFF_HEADER_LENGTH;
  while (at + RIFF_CHUNK_HEADER <= data.length) {
    const size = data.readUInt32LE(at + FOURCC_LENGTH);
    const end = Math.min(data.length, at + RIFF_CHUNK_HEADER + size + (size % 2));
    const fourcc = data.toString('latin1', at, at + FOURCC_LENGTH);
    if (fourcc !== WEBP_EXIF) chunks.push(Buffer.from(data.subarray(at, end)));
    at = end;
  }
  const extended = chunks.find(
    chunk => chunk.toString('latin1', 0, FOURCC_LENGTH) === WEBP_EXTENDED
  );
  if (extended)
    extended.writeUInt8(extended.readUInt8(RIFF_CHUNK_HEADER) & ~VP8X_EXIF_FLAG, RIFF_CHUNK_HEADER);
  const header = Buffer.from(data.subarray(0, RIFF_HEADER_LENGTH));
  const body = Buffer.concat(chunks);
  header.writeUInt32LE(body.length + FOURCC_LENGTH, RIFF_SIZE_OFFSET);
  return Buffer.concat([header, body]);
}

const STRIPPERS: Readonly<Record<ImageType, (data: Buffer) => Buffer>> = {
  [ImageType.Jpeg]: stripJpeg,
  [ImageType.Png]: stripPng,
  [ImageType.Webp]: stripWebp,
};

/** The photo without its metadata. */
export function stripMetadata(data: Buffer, type: ImageType): Buffer {
  return STRIPPERS[type](data);
}
