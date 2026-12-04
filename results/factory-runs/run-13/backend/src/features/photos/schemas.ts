import { Type, type Static } from '@sinclair/typebox';
import { PhotoSize } from '../../core/db-schema.ts';
import { IdText } from '../../core/ids.ts';

export const PhotoFileParams = Type.Object(
  {
    photoId: IdText,
    size: Type.Enum(PhotoSize, { description: 'Widths in photos.srcsetWidths' }),
  },
  { additionalProperties: false }
);
export type PhotoFileParams = Static<typeof PhotoFileParams>;

/** The picture itself: bytes, with the type of its content. */
export const PhotoFile = Type.Unsafe<Buffer>({ type: 'string', format: 'binary' });
