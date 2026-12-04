import { describe, it, expect } from 'vitest';
import { PhotoQueueItem } from '../models/photo-queue-item.model';
import { PhotoQueueStatus } from '../models/photo-queue-status.enum';
import { buildPhotoQueueRows } from './build-photo-queue-rows.util';

const buildItem = (id: string, extra: Partial<PhotoQueueItem> = {}): PhotoQueueItem => ({
  id,
  name: `${id}.webp`,
  sizeBytes: 184 * 1024,
  previewUrl: `/${id}.webp`,
  ...extra,
});

describe('buildPhotoQueueRows', () => {
  it('F-12 AC-3: marks only the first photo as the main one and only the last as the last, with its status and size in words', () => {
    const rows = buildPhotoQueueRows(
      [buildItem('a'), buildItem('b', { progress: 10 }), buildItem('c')],
      'uk-UA'
    );

    expect(rows.map(row => [row.item.id, row.isMain, row.isLast])).toEqual([
      ['a', true, false],
      ['b', false, false],
      ['c', false, true],
    ]);
    expect(rows.map(row => row.status)).toEqual([
      PhotoQueueStatus.Ready,
      PhotoQueueStatus.Uploading,
      PhotoQueueStatus.Ready,
    ]);
    expect(rows[0].sizeText).toBe('184 КБ');
  });

  it('F-12 AC-3: a single photo is both the main one and the last; none gives no rows', () => {
    expect(buildPhotoQueueRows([buildItem('a')], 'uk-UA')[0]).toMatchObject({
      isMain: true,
      isLast: true,
    });
    expect(buildPhotoQueueRows([], 'uk-UA')).toEqual([]);
  });

  it('F-34 AC-2: gives no size text to a photo whose size is not known', () => {
    const rows = buildPhotoQueueRows(
      [buildItem('a', { sizeBytes: null }), buildItem('b', { sizeBytes: undefined })],
      'uk-UA'
    );

    expect(rows.map(row => row.sizeText)).toEqual(['', '']);
  });
});
