import { PhotoQueueItem } from '../models/photo-queue-item.model';
import { PhotoQueueStatus } from '../models/photo-queue-status.enum';

/** What a photo of the queue is doing: refused when it has an error, on its way while it has a progress, otherwise ready. */
export function findPhotoQueueStatus(item: PhotoQueueItem): PhotoQueueStatus {
  if (item.error) return PhotoQueueStatus.Failed;
  return typeof item.progress === 'number' ? PhotoQueueStatus.Uploading : PhotoQueueStatus.Ready;
}
