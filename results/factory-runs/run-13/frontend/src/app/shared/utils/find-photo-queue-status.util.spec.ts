import { describe, it, expect } from 'vitest';
import { PhotoQueueItem } from '../models/photo-queue-item.model';
import { PhotoQueueStatus } from '../models/photo-queue-status.enum';
import { findPhotoQueueStatus } from './find-photo-queue-status.util';

const ITEM: PhotoQueueItem = { id: 'a', name: 'a.webp', sizeBytes: 1, previewUrl: '/a.webp' };

describe('findPhotoQueueStatus', () => {
  it('F-12 AC-3: is ready without progress or error, uploading with a progress (0 included), failed with an error', () => {
    expect(findPhotoQueueStatus(ITEM)).toBe(PhotoQueueStatus.Ready);
    expect(findPhotoQueueStatus({ ...ITEM, progress: 0 })).toBe(PhotoQueueStatus.Uploading);
    expect(findPhotoQueueStatus({ ...ITEM, progress: 60 })).toBe(PhotoQueueStatus.Uploading);
    expect(findPhotoQueueStatus({ ...ITEM, error: 'Too big' })).toBe(PhotoQueueStatus.Failed);
  });

  it('F-12 AC-3: an error wins over a progress', () => {
    expect(findPhotoQueueStatus({ ...ITEM, progress: 60, error: 'Too big' })).toBe(
      PhotoQueueStatus.Failed
    );
  });
});
