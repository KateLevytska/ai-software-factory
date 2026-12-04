// B-06 AC-5: the file storage behind the photos: the local disk, keys that stay inside its folder.
import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { createDiskStorage } from '../../src/core/file-storage.ts';

const folders: string[] = [];

afterEach(async () => {
  await Promise.all(folders.splice(0).map(folder => rm(folder, { recursive: true, force: true })));
});

async function openStorage() {
  const folder = await mkdtemp(join(tmpdir(), 'hotel-storage-'));
  folders.push(folder);
  return { folder, storage: createDiskStorage(folder) };
}

describe('createDiskStorage', () => {
  it('B-06 AC-5: keeps the bytes under the key, replaces them and gives them back', async () => {
    const { storage } = await openStorage();

    await storage.put('photos/a/large', Buffer.from('first'), 'image/webp');
    await storage.put('photos/a/large', Buffer.from('second'), 'image/webp');

    expect((await storage.get('photos/a/large'))?.toString()).toBe('second');
  });

  it('B-06 AC-5: leaves no partial file behind a write', async () => {
    const { folder, storage } = await openStorage();

    await storage.put('photos/a/large', Buffer.from('bytes'), 'image/webp');

    expect(await readdir(join(folder, dirname('photos/a/large')))).toEqual(['large']);
  });

  it('B-06 AC-5: a file that is not there is undefined, and removing it twice is no error', async () => {
    const { storage } = await openStorage();
    await storage.put('photos/a/large', Buffer.from('bytes'), 'image/webp');

    await storage.remove('photos/a/large');
    await storage.remove('photos/a/large');

    expect(await storage.get('photos/a/large')).toBeUndefined();
  });

  it('B-06 AC-5: a key outside the folder is refused, never read, written or removed', async () => {
    const { storage } = await openStorage();

    await expect(storage.put('../escape', Buffer.from('x'), 'image/webp')).rejects.toThrow(
      'outside the storage'
    );
    await expect(storage.get('/etc/passwd')).rejects.toThrow('outside the storage');
    await expect(storage.remove('photos/../../escape')).rejects.toThrow('outside the storage');
  });

  it('B-06 AC-5: a key that names a folder is an error of the disk, not a missing file', async () => {
    const { storage } = await openStorage();
    await storage.put('photos/a/large', Buffer.from('bytes'), 'image/webp');

    await expect(storage.get('photos/a')).rejects.toThrow();
  });
});
