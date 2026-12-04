/** What is reviewed, as the dialog shows it: the resource of a completed booking (e.g. a hotel after the stay). */
export interface ReviewSubject {
  readonly name: string;
  readonly place: string;
  readonly photo: string | null;
  /** Its current score: its reviews' mean (`fields.ratingMax` scale); none before a rated review. */
  readonly score: number | null;
}
