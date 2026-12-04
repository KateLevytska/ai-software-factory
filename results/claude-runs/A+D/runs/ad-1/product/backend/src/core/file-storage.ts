// Files (photos) behind one interface: the local disk now, an S3 bucket later; the database keeps
// the key, never a URL (domain mapping: files).
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';

export interface FileStorage {
  save(key: string, data: Buffer): Promise<void>;
  /** The file's bytes, or null when there is none. */
  read(key: string): Promise<Buffer | null>;
  /** Removes the file; a missing one is no error. */
  remove(key: string): Promise<void>;
}

/** A key the storage itself made: letters, digits, one dot; never a path. */
const SAFE_KEY = /^[a-z0-9]+\.[a-z0-9]+$/;
const NOT_FOUND = 'ENOENT';

export class LocalDiskStorage implements FileStorage {
  private readonly folder: string;

  constructor(folder: string) {
    this.folder = resolve(folder);
  }

  async save(key: string, data: Buffer): Promise<void> {
    await mkdir(this.folder, { recursive: true });
    await writeFile(this.locate(key), data);
  }

  async read(key: string): Promise<Buffer | null> {
    if (!SAFE_KEY.test(key)) return null;
    try {
      return await readFile(this.locate(key));
    } catch (error) {
      if ((error as { code?: string }).code === NOT_FOUND) return null;
      throw error;
    }
  }

  async remove(key: string): Promise<void> {
    await rm(this.locate(key), { force: true });
  }

  private locate(key: string): string {
    if (!SAFE_KEY.test(key)) throw new Error(`not a file key: ${key}`);
    return join(this.folder, key);
  }
}
