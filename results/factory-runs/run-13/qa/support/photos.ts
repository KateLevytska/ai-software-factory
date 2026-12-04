import { randomUUID } from 'node:crypto';
import { crc32, deflateSync } from 'node:zlib';
import type { APIRequestContext, APIResponse } from '@playwright/test';
import type { Made } from './accounts.ts';
import { buildBearer, hasStatus, HttpStatus } from './http.ts';
import { PRODUCT_CONFIG } from './product.ts';

export enum PhotoFormat {
  Jpeg = 'image/jpeg',
  Png = 'image/png',
  Webp = 'image/webp',
}

export enum PhotoSize {
  Small = 'small',
  Medium = 'medium',
  Large = 'large',
}

export enum OtherKind {
  Text = 'text',
  Gif = 'gif',
  Pdf = 'pdf',
}

/** The widths of the photo's sizes: the product's srcset widths. */
export const PHOTO_WIDTHS = PRODUCT_CONFIG.photos.srcsetWidths;

/** The paths of the renditions of a stored photo, as POST /admin/photos answers. */
export interface PhotoPaths {
  id: string;
  small: string;
  medium: string;
  large: string;
}

/** A photo built for a test: its bytes, the type its content has and the texts of the metadata inside it. */
export interface BuiltPhoto {
  bytes: Buffer;
  format: PhotoFormat;
  metadata: string[];
}

export interface BuildPhotoOptions {
  /** Add an EXIF block and an XMP packet, each with a text of its own. */
  withMetadata?: boolean;
  /** Pixel width (a PNG's own; the others have none that matters). */
  width?: number;
  /** Make the file exactly this many bytes long. */
  totalBytes?: number;
}

export interface SendOptions {
  /** The access token of the sender; none sends no session. */
  token?: string;
  /** The Content-Type the request claims; the format's own when not set. */
  contentType?: string;
  /** The type of the bytes, which the Content-Type is taken from (PNG when not set). */
  format?: PhotoFormat;
}

const DEFAULT_WIDTH = 4;
const BYTES_PER_PIXEL = 3;
const CHUNK_OVERHEAD = 12;
const PNG_WIDTH_OFFSET = 16;
const PNG_SIGNATURE = '89504e470d0a1a0a';
const PNG_HEADER_TAIL = '0802000000';
const JPEG_START = 'ffd8';
const JPEG_END = 'ffd9';
const JPEG_QUANT_VALUES = 64;
const JPEG_BODY =
  'ffdb004300' +
  '01'.repeat(JPEG_QUANT_VALUES) +
  'ffc00011080001000103' +
  '011100021101031101' +
  'ffda000c03010002110311003f00' +
  '3fff00';
const EXIF_PREFIX = 'Exif\0\0II*\0';
// The identifier XMP in a JPEG starts with (a name, not an address anyone calls).
const XMP_NAMESPACE = ['http:', '', 'ns.adobe.com', 'xap', '1.0', '\0'].join('/');
const PNG_XMP_KEYWORD = 'XML:com.adobe.xmp\0\0\0\0\0';
const WEBP_IMAGE = '2f00000010000000';
const WEBP_FLAGS_METADATA = '0c000000';
const WEBP_FLAGS_NONE = '00000000';
const WEBP_CANVAS_SIZE = '000000000000';
const JPEG_SEGMENT_OVERHEAD = 2;
const JPEG_PAD_SEGMENT_MAX = 65_000;
const WORD = 2;
const UINT32_BYTES = 4;
const WEBP_FIXED_BYTES = 20;

function writeBigEndian(value: number): Buffer {
  const out = Buffer.alloc(UINT32_BYTES);
  out.writeUInt32BE(value, 0);
  return out;
}

function writeLittleEndian(value: number): Buffer {
  const out = Buffer.alloc(UINT32_BYTES);
  out.writeUInt32LE(value, 0);
  return out;
}

function buildMarkers(): { exif: string; xmp: string } {
  const unique = randomUUID();
  return { exif: `QA-EXIF-${unique}`, xmp: `QA-XMP-${unique}` };
}

function buildPngChunk(type: string, data: Buffer): Buffer {
  const typed = Buffer.concat([Buffer.from(type, 'latin1'), data]);
  return Buffer.concat([writeBigEndian(data.length), typed, writeBigEndian(crc32(typed))]);
}

function buildPngBytes(options: BuildPhotoOptions): BuiltPhoto {
  const width = options.width ?? DEFAULT_WIDTH;
  const markers = buildMarkers();
  const header = Buffer.concat([
    writeBigEndian(width),
    writeBigEndian(1),
    Buffer.from(PNG_HEADER_TAIL, 'hex'),
  ]);
  const pixels = deflateSync(Buffer.alloc(1 + width * BYTES_PER_PIXEL));
  const metadata = options.withMetadata
    ? [
        buildPngChunk('eXIf', Buffer.from(`${EXIF_PREFIX}${markers.exif}`, 'latin1')),
        buildPngChunk('iTXt', Buffer.from(`${PNG_XMP_KEYWORD}${markers.xmp}`, 'latin1')),
      ]
    : [];
  const parts = [
    Buffer.from(PNG_SIGNATURE, 'hex'),
    buildPngChunk('IHDR', header),
    ...metadata,
    buildPngChunk('IDAT', pixels),
  ];
  const end = buildPngChunk('IEND', Buffer.alloc(0));
  const size = parts.reduce((sum, part) => sum + part.length, 0) + end.length;
  if (options.totalBytes !== undefined) {
    const padding = Buffer.alloc(options.totalBytes - size - CHUNK_OVERHEAD);
    parts.push(buildPngChunk('prVt', padding));
  }
  return {
    bytes: Buffer.concat([...parts, end]),
    format: PhotoFormat.Png,
    metadata: options.withMetadata ? [markers.exif, markers.xmp] : [],
  };
}

function buildJpegSegment(marker: string, payload: Buffer): Buffer {
  const length = Buffer.alloc(WORD);
  length.writeUInt16BE(payload.length + JPEG_SEGMENT_OVERHEAD, 0);
  return Buffer.concat([Buffer.from(marker, 'hex'), length, payload]);
}

function buildJpegBytes(options: BuildPhotoOptions): BuiltPhoto {
  const markers = buildMarkers();
  const metadata = options.withMetadata
    ? [
        buildJpegSegment('ffe1', Buffer.from(`${EXIF_PREFIX}${markers.exif}`, 'latin1')),
        buildJpegSegment('ffe1', Buffer.from(`${XMP_NAMESPACE}${markers.xmp}`, 'latin1')),
      ]
    : [];
  const parts = [Buffer.from(JPEG_START, 'hex'), ...metadata, Buffer.from(JPEG_BODY, 'hex')];
  const end = Buffer.from(JPEG_END, 'hex');
  let size = parts.reduce((sum, part) => sum + part.length, 0) + end.length;
  if (options.totalBytes !== undefined) {
    // Padding is a run of comment segments before the picture's end: still a JPEG.
    while (size < options.totalBytes) {
      const room = options.totalBytes - size;
      const segment = Math.min(room, JPEG_PAD_SEGMENT_MAX);
      const payloadLength = Math.max(segment - WORD - JPEG_SEGMENT_OVERHEAD, 0);
      const comment = buildJpegSegment('fffe', Buffer.alloc(payloadLength));
      parts.push(comment);
      size += comment.length;
    }
  }
  return {
    bytes: Buffer.concat([...parts, end]),
    format: PhotoFormat.Jpeg,
    metadata: options.withMetadata ? [markers.exif, markers.xmp] : [],
  };
}

function buildWebpChunk(type: string, data: Buffer): Buffer {
  const padding = data.length % WORD === 1 ? Buffer.alloc(1) : Buffer.alloc(0);
  return Buffer.concat([
    Buffer.from(type, 'latin1'),
    writeLittleEndian(data.length),
    data,
    padding,
  ]);
}

function buildWebpBytes(options: BuildPhotoOptions): BuiltPhoto {
  const markers = buildMarkers();
  const flags = options.withMetadata ? WEBP_FLAGS_METADATA : WEBP_FLAGS_NONE;
  const metadata = options.withMetadata
    ? [
        buildWebpChunk('EXIF', Buffer.from(`${EXIF_PREFIX}${markers.exif}`, 'latin1')),
        buildWebpChunk('XMP ', Buffer.from(markers.xmp, 'latin1')),
      ]
    : [];
  const chunks = [
    buildWebpChunk('VP8X', Buffer.from(flags + WEBP_CANVAS_SIZE, 'hex')),
    ...metadata,
    buildWebpChunk('VP8L', Buffer.from(WEBP_IMAGE, 'hex')),
  ];
  if (options.totalBytes !== undefined) {
    const used = chunks.reduce((sum, chunk) => sum + chunk.length, 0);
    chunks.push(buildWebpChunk('PAD ', Buffer.alloc(options.totalBytes - used - WEBP_FIXED_BYTES)));
  }
  const body = Buffer.concat([Buffer.from('WEBP', 'latin1'), ...chunks]);
  return {
    bytes: Buffer.concat([Buffer.from('RIFF', 'latin1'), writeLittleEndian(body.length), body]),
    format: PhotoFormat.Webp,
    metadata: options.withMetadata ? [markers.exif, markers.xmp] : [],
  };
}

/** A photo of the given format, built from bytes (no image library): small, optionally with EXIF and XMP texts inside. */
export function buildPhoto(format: PhotoFormat, options: BuildPhotoOptions = {}): BuiltPhoto {
  if (format === PhotoFormat.Jpeg) return buildJpegBytes(options);
  if (format === PhotoFormat.Png) return buildPngBytes(options);
  return buildWebpBytes(options);
}

/** Bytes that are not an image of any accepted type: text, a GIF, a PDF. */
export function buildOtherBytes(kind: OtherKind): Buffer {
  if (kind === OtherKind.Gif) return Buffer.from('GIF89a\x01\x00\x01\x00\x80\x00\x00', 'latin1');
  if (kind === OtherKind.Pdf) return Buffer.from('%PDF-1.4\n%QA\n', 'latin1');
  return Buffer.from(`QA not a photo ${randomUUID()}`, 'utf8');
}

/** The pixel width a PNG says it has (its header). */
export function readPngWidth(bytes: Buffer): number {
  return bytes.readUInt32BE(PNG_WIDTH_OFFSET);
}

/** Whether the bytes hold the text anywhere. */
export function hasText(bytes: Buffer, text: string): boolean {
  return bytes.includes(Buffer.from(text, 'latin1'));
}

/** The headers of an upload: the bearer token of the sender, if any, and the Content-Type (the claimed one, else the type's own, else PNG). */
export function buildHeaders(options: SendOptions): Record<string, string> {
  return {
    ...(options.token ? buildBearer(options.token) : {}),
    'content-type': options.contentType ?? options.format ?? PhotoFormat.Png,
  };
}

/** POST /admin/photos with raw bytes, answered as it is: for the test of the operation itself. */
export async function sendPhotoUpload(
  api: APIRequestContext,
  bytes: Buffer,
  options: SendOptions
): Promise<APIResponse> {
  return api.post('admin/photos', { headers: buildHeaders(options), data: bytes });
}

/** PUT /admin/photos/{id}/renditions/{size} with raw bytes, answered as it is. */
export async function sendRendition(
  api: APIRequestContext,
  target: { photoId: string; size: string },
  upload: { bytes: Buffer } & SendOptions
): Promise<APIResponse> {
  return api.put(`admin/photos/${target.photoId}/renditions/${target.size}`, {
    headers: buildHeaders(upload),
    data: upload.bytes,
  });
}

/** GET /photos/{id}/{size}, answered as it is (no session: it is public). */
export async function readPhoto(
  api: APIRequestContext,
  photoId: string,
  size: string
): Promise<APIResponse> {
  return api.get(`photos/${photoId}/${size}`);
}

/** POST /test/cleanup of photos, answered as it is: it removes their files and rows for good. */
export async function sendPhotoCleanup(
  api: APIRequestContext,
  photoIds: string[]
): Promise<APIResponse> {
  return api.post('test/cleanup', { data: { photoIds } });
}

/** Reads the paths a stored photo (201) was answered with and registers it for the cleanup. */
export async function readStoredPhoto(response: APIResponse, made: Made): Promise<PhotoPaths> {
  const paths = (await response.json()) as PhotoPaths;
  made.photoIds.push(paths.id);
  return paths;
}

/** Uploads a photo as the admin does, checks it was stored (201) and registers it for the cleanup. */
export async function createPhoto(
  api: APIRequestContext,
  uploader: { token: string; made: Made },
  photo: BuiltPhoto
): Promise<PhotoPaths> {
  const response = await sendPhotoUpload(api, photo.bytes, {
    token: uploader.token,
    format: photo.format,
  });
  if (!hasStatus(response, HttpStatus.Created))
    throw new Error(`POST /admin/photos answered ${response.status()}: ${await response.text()}`);
  return readStoredPhoto(response, uploader.made);
}

/** Stores the small or the medium rendition as the admin does and checks it was stored (204). */
export async function createRendition(
  api: APIRequestContext,
  target: { photoId: string; size: PhotoSize; token: string },
  photo: BuiltPhoto
): Promise<void> {
  const response = await sendRendition(api, target, {
    bytes: photo.bytes,
    token: target.token,
    format: photo.format,
  });
  if (!hasStatus(response, HttpStatus.NoContent))
    throw new Error(
      `PUT /admin/photos/${target.photoId}/renditions/${target.size} answered ${response.status()}`
    );
}
