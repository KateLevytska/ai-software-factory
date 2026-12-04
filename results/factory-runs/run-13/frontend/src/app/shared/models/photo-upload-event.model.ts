import type { Photo } from '@shared/api/generated/api-models';

/** What an upload tells while it runs: how much of the photo has been sent (0 to 100), and the stored photo once every width is stored. */
export interface PhotoUploadEvent {
  readonly progress: number;
  readonly photo: Photo | null;
}
