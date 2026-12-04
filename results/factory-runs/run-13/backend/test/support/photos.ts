// Photos for tests: small files of each type that carry metadata a photo must lose, and the requests
// that upload them. The pictures are made of the real containers' structure, byte by byte.
import type { FastifyInstance, InjectOptions, LightMyRequestResponse } from 'fastify';
import { ImageType } from '../../src/core/photo-bytes.ts';
import type { Photo } from '../../src/core/photo-schema.ts';
import { Role } from '../../src/core/security.ts';
import { bearer, createSignedInUser } from './app.ts';

/** What a test finds, or must not find, in the bytes it gets back. */
export const PICTURE = 'THE-PICTURE-ITSELF';
export const EXIF_MARK = 'SECRET-EXIF-GPS-POSITION';
export const XMP_MARK = 'SECRET-XMP-PACKET';
export const COMMENT_MARK = 'SECRET-COMMENT';
/** What a JPEG may carry after its end: not part of the picture, so not kept. */
export const AFTER_THE_IMAGE = 'SECRET-AFTER-THE-IMAGE';

const encodeLatin1 = (text: string): Buffer => Buffer.from(text, 'latin1');

function buildJpegSegment(marker: number, data: Buffer): Buffer {
  const head = Buffer.from([0xff, marker, 0, 0]);
  head.writeUInt16BE(data.length + 2, 2);
  return Buffer.concat([head, data]);
}

/** A JPEG with a JFIF header, EXIF, XMP and a comment before its scan; `padding` bytes more of picture. */
export function buildJpeg(padding = 0): Buffer {
  return Buffer.concat([
    Buffer.from([0xff, 0xd8]),
    buildJpegSegment(0xe0, encodeLatin1('JFIF\0')),
    buildJpegSegment(0xe1, encodeLatin1(`Exif\0\0${EXIF_MARK}`)),
    buildJpegSegment(0xe1, encodeLatin1(`http://ns.adobe.com/xap/1.0/\0${XMP_MARK}`)),
    buildJpegSegment(0xfe, encodeLatin1(COMMENT_MARK)),
    buildJpegSegment(0xdb, encodeLatin1('quantisation')),
    buildJpegSegment(0xda, Buffer.from([1, 1, 0, 0, 0x3f, 0])),
    encodeLatin1(PICTURE),
    Buffer.alloc(padding, 0x11),
    Buffer.from([0xff, 0xd9]),
    encodeLatin1(AFTER_THE_IMAGE),
  ]);
}

function buildPngChunk(type: string, data: Buffer): Buffer {
  const head = Buffer.alloc(4);
  head.writeUInt32BE(data.length);
  return Buffer.concat([head, encodeLatin1(type), data, Buffer.alloc(4)]);
}

/** A PNG with EXIF, XMP (an iTXt chunk) and a text chunk between its header and its data. */
export function buildPng(): Buffer {
  return Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    buildPngChunk('IHDR', Buffer.alloc(13)),
    buildPngChunk('eXIf', encodeLatin1(EXIF_MARK)),
    buildPngChunk('iTXt', encodeLatin1(`XML:com.adobe.xmp\0${XMP_MARK}`)),
    buildPngChunk('tEXt', encodeLatin1(`Comment\0${COMMENT_MARK}`)),
    buildPngChunk('IDAT', encodeLatin1(PICTURE)),
    buildPngChunk('IEND', Buffer.alloc(0)),
  ]);
}

function buildWebpChunk(name: string, data: Buffer): Buffer {
  const head = Buffer.alloc(8);
  head.write(name, 'latin1');
  head.writeUInt32LE(data.length, 4);
  return Buffer.concat([head, data, Buffer.alloc(data.length % 2)]);
}

/** The flags of a WebP's extended header: EXIF and XMP present. */
export const WEBP_METADATA_FLAGS = 0b1100;

/** A WebP in the extended format that says it holds EXIF and XMP, and does. */
export function buildWebp(): Buffer {
  const header = Buffer.alloc(10);
  header[0] = WEBP_METADATA_FLAGS;
  const chunks = Buffer.concat([
    buildWebpChunk('VP8X', header),
    buildWebpChunk('VP8 ', encodeLatin1(PICTURE)),
    buildWebpChunk('EXIF', encodeLatin1(EXIF_MARK)),
    buildWebpChunk('XMP ', encodeLatin1(XMP_MARK)),
  ]);
  const riff = Buffer.alloc(12);
  riff.write('RIFF', 'latin1');
  riff.writeUInt32LE(chunks.length + 4, 4);
  riff.write('WEBP', 8, 'latin1');
  return Buffer.concat([riff, chunks]);
}

/** One photo of each type of `photos.formats`. */
export const BUILDERS: Record<ImageType, () => Buffer> = {
  [ImageType.Jpeg]: buildJpeg,
  [ImageType.Png]: buildPng,
  [ImageType.Webp]: buildWebp,
};

/** Whether the bytes still hold anything of the metadata the builders put in. */
export const isMetadataLeft = (bytes: Buffer): boolean =>
  [EXIF_MARK, XMP_MARK, COMMENT_MARK, AFTER_THE_IMAGE].some(mark => bytes.includes(mark));

/** An admin with a session: the one who uploads photos. */
export async function createAdminHeaders(app: FastifyInstance): Promise<{ authorization: string }> {
  return bearer((await createSignedInUser(app, Role.Admin)).session);
}

/** Sends the bytes the way the web client does: as the body, with a Content-Type of its own choosing. */
export function sendPhoto(
  app: FastifyInstance,
  request: {
    method: InjectOptions['method'];
    url: string;
    headers?: Record<string, string>;
    bytes?: Buffer;
  }
): Promise<LightMyRequestResponse> {
  return app.inject({
    method: request.method,
    url: request.url,
    headers: request.headers ?? {},
    ...(request.bytes ? { payload: request.bytes } : {}),
  });
}

/** An admin uploads a photo; the answer is the contract's `Photo`. */
export async function uploadPhoto(
  app: FastifyInstance,
  admin: { authorization: string },
  bytes: Buffer = buildWebp()
): Promise<Photo> {
  const response = await sendPhoto(app, {
    method: 'POST',
    url: '/admin/photos',
    headers: { ...admin, 'content-type': ImageType.Webp },
    bytes,
  });
  if (response.statusCode !== 201) throw new Error(`photo refused: ${response.body}`);
  return response.json<Photo>();
}
