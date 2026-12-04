import { PhotoQueueItem } from '../models/photo-queue-item.model';
import { PhotoQueueRow } from '../models/photo-queue-row.model';
import { findPhotoQueueStatus } from './find-photo-queue-status.util';
import { formatFileSize } from './format-file-size.util';

/** The rows of the queue as they are drawn: each photo with what it is doing, its size in words and whether it is the first (the main one) or the last. */
export function buildPhotoQueueRows(
  items: readonly PhotoQueueItem[],
  locale: string
): PhotoQueueRow[] {
  return items.map((item, index) => ({
    item,
    status: findPhotoQueueStatus(item),
    sizeText: item.sizeBytes == null ? '' : formatFileSize(item.sizeBytes, locale),
    isMain: index === 0,
    isLast: index === items.length - 1,
  }));
}
