// The one interface the product's files sit behind: the local disk now, an S3 bucket later.
// The database keeps the key, never a path or a URL (data-model.md: `photo_renditions.file_key`).
import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { dirname, resolve, sep } from 'node:path';

export interface FileStorage {
  /** Stores the bytes under the key, replacing what is there; a reader sees the old file or the new one, never half. */
  put(key: string, bytes: Buffer, contentType: string): Promise<void>;
  /** The bytes under the key; `undefined` when there is no such file. */
  get(key: string): Promise<Buffer | undefined>;
  /** Removes the file; a file that is not there is already removed. */
  remove(key: string): Promise<void>;
}

const isMissingFile = (error: unknown): boolean => (error as { code?: string }).code === 'ENOENT';

/** The files of a folder of the local disk. */
export function createDiskStorage(directory: string): FileStorage {
  const root = resolve(directory);
  /** A key names a file inside the folder: `..` and absolute keys never leave it. */
  function buildPath(key: string): string {
    const path = resolve(root, key);
    if (!path.startsWith(root + sep)) throw new Error(`The key ${key} is outside the storage.`);
    return path;
  }
  return {
    async put(key, bytes) {
      const path = buildPath(key);
      await mkdir(dirname(path), { recursive: true });
      const partial = `${path}.${randomUUID()}.part`;
      await writeFile(partial, bytes);
      await rename(partial, path);
    },
    async get(key) {
      try {
        return await readFile(buildPath(key));
      } catch (error) {
        if (isMissingFile(error)) return undefined;
        throw error;
      }
    },
    async remove(key) {
      await rm(buildPath(key), { force: true });
    },
  };
}
