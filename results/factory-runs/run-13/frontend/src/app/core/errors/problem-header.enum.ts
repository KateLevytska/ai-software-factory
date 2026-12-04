/** Headers of an error answer that carry a number the client's own texts use (the API contract's sign-in). */
export enum ProblemHeader {
  AttemptsLeft = 'X-Sign-In-Attempts-Left',
  RetryAfter = 'Retry-After',
}
