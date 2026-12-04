/**
 * What a page says when a request fails, in the UI's language (FE-ERR-05): a text per domain rule,
 * per status, and one for everything else. The server's `detail` is never shown: it is for logs.
 */
export interface FailureTexts {
  readonly byRule?: Readonly<Record<string, string>>;
  readonly byStatus?: Readonly<Partial<Record<number, string>>>;
  readonly fallback: string;
  /**
   * Statuses whose answer the server writes for a person in the UI's language (the sign-in's
   * attempts left and its pause, DEF-SEC-01/02): their `detail` is shown as it is.
   */
  readonly serverWordsFor?: readonly number[];
}
