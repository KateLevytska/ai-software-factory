/** A review as the user writes it: stars (none until chosen) and a comment, both optional. */
export interface ReviewDraft {
  readonly rating: number | null;
  readonly comment: string;
}
