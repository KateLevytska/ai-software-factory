/** The only error shape components see (FE-ERR-01). `status` 0 means a network failure. */
export interface AppError {
  readonly status: number;
  /** What the server says went wrong (problem `detail`), or a generic text. */
  readonly message: string;
  /** The domain rule the server enforced (problem `rule`, e.g. BKG-INV-001), when it names one. */
  readonly rule: string | null;
  /** Messages per form field (problem `errors[]`). */
  readonly fieldErrors: Readonly<Record<string, string>>;
  /** Sign-in attempts left (header `X-Sign-In-Attempts-Left` of a 401), when the answer says. */
  readonly attemptsLeft: number | null;
  /** Seconds to wait (header `Retry-After` of a 429), when the answer says. */
  readonly retryAfterSeconds: number | null;
}
