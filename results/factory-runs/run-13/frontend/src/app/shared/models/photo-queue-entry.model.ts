import type { Photo } from '@shared/api/generated/api-models';

/** One photo of a form's queue as the form keeps it: what it is, how far it is sent, and the stored photo once it is. */
export interface PhotoQueueEntry {
  readonly id: string;
  readonly name: string;
  readonly sizeBytes: number | null;
  readonly previewUrl: string;
  /** 0 to 100 while it is on its way; none once it is stored or refused. */
  readonly progress: number | null;
  readonly error: string | null;
  /** The stored photo the record's save names; none while it is on its way or refused. */
  readonly photo: Photo | null;
}
