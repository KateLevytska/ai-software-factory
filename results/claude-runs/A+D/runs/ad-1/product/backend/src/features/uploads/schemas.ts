// An uploaded photo and the parameters of a stored file (DEF-IMG-01).
import { Type, type Static } from '@sinclair/typebox';

export const Upload = Type.Object({
  /** The key a save names the photo by. */
  key: Type.String(),
  url: Type.String(),
});
export type Upload = Static<typeof Upload>;

export const FileParams = Type.Object({ key: Type.String({ pattern: '^[a-z0-9]+\\.[a-z0-9]+$' }) });
export type FileParams = Static<typeof FileParams>;
