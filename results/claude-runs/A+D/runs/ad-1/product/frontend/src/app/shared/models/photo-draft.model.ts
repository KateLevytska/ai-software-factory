/** Where a photo of a form is: kept from the record, sending, or refused. */
export enum PhotoDraftStatus {
  Ready = 'ready',
  Uploading = 'uploading',
  Failed = 'failed',
}

/** A photo of a form before its save (BKG-RES-003): the save names the ready ones by key. */
export interface PhotoDraft {
  /** The draft's own id, stable while it is moved. */
  readonly id: string;
  /** The stored file the form shows; none until the photo is sent. */
  readonly url: string | null;
  readonly key: string | null;
  readonly status: PhotoDraftStatus;
  readonly error: string | null;
}
