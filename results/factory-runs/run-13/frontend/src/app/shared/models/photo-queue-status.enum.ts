/** What a photo of the queue (`ht-photos-queue`) is doing: waiting saved, on its way or refused. */
export enum PhotoQueueStatus {
  Ready = 'ready',
  Uploading = 'uploading',
  Failed = 'failed',
}
