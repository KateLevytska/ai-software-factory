/** A photo waiting in a record's form (`ht-photos-queue`, DEF-FORM-03), as the form gives it to the queue. */
export interface PhotoQueueItem {
  readonly id: string;
  /** The file's name. */
  readonly name: string;
  /** The file's size; none for a photo already saved, whose size the API does not give. */
  readonly sizeBytes?: number | null;
  /** The address of its thumbnail: the chosen file's preview or the saved photo. */
  readonly previewUrl: string;
  /** How much of it has been sent, 0 to 100, while it is on its way; none once it is not. */
  readonly progress?: number | null;
  /** The app's own words for why this photo was refused; none when it was not. */
  readonly error?: string | null;
}
