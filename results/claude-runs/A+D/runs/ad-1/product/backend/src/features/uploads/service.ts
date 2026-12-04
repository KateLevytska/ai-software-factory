// Photos: checked by their bytes, stripped of metadata, kept in the file storage under a key the
// database records (DEF-IMG-01, DEF-ACC-11).
import type { Deps } from '../../core/deps.ts';
import { FieldViolation, NotFound } from '../../core/errors.ts';
import { generateFileKey } from '../../core/crypto.ts';
import { buildFileUrl } from '../../core/file-url.ts';
import { detectImageType, IMAGE_EXTENSIONS, stripMetadata } from '../../core/images.ts';
import { countUploads, findUploadType, insertUpload } from './repository.ts';
import type { Upload } from './schemas.ts';

const NOT_A_PHOTO = 'The file is not a JPG, PNG or WebP photo.';
const UNKNOWN_PHOTO = 'A photo of the list was not uploaded.';
const NO_FILE = 'There is no such file.';

/** Keeps a photo the person uploaded; the field names where a wrong file is reported. */
export async function savePhoto(
  deps: Deps,
  upload: { ownerId: string; data: unknown; field: string }
): Promise<Upload> {
  const data = Buffer.isBuffer(upload.data) ? upload.data : Buffer.alloc(0);
  const type = detectImageType(data);
  if (!type) throw new FieldViolation(upload.field, NOT_A_PHOTO);
  const clean = stripMetadata(data, type);
  const key = generateFileKey(IMAGE_EXTENSIONS[type]);
  await deps.storage.save(key, clean);
  await insertUpload(deps.db, {
    key,
    ownerId: upload.ownerId,
    contentType: type,
    sizeBytes: clean.length,
  });
  return { key, url: buildFileUrl(deps.config.publicUrl, key) };
}

/** A stored file and its type, for serving it. */
export async function readStoredFile(
  deps: Deps,
  key: string
): Promise<{ data: Buffer; contentType: string }> {
  const contentType = await findUploadType(deps.db, key);
  const data = contentType ? await deps.storage.read(key) : null;
  if (!contentType || !data) throw new NotFound(NO_FILE);
  return { data, contentType };
}

/** Every key of a save is an uploaded photo (422 at the field otherwise). */
export async function checkUploadedPhotos(
  deps: Deps,
  keys: readonly string[],
  field: string
): Promise<void> {
  const unique = [...new Set(keys)];
  if (unique.length !== keys.length || (await countUploads(deps.db, unique)) !== unique.length)
    throw new FieldViolation(field, UNKNOWN_PHOTO);
}
