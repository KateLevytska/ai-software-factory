import { PhotoQueueItem } from './photo-queue-item.model';
import { PhotoQueueStatus } from './photo-queue-status.enum';

/** One row of the queue as it is drawn: the photo, what it is doing, its size in words and its place in the list. */
export interface PhotoQueueRow {
  readonly item: PhotoQueueItem;
  readonly status: PhotoQueueStatus;
  readonly sizeText: string;
  /** The first photo is the main one. */
  readonly isMain: boolean;
  readonly isLast: boolean;
}
