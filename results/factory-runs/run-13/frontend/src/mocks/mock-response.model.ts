import type { FieldProblem, Problem } from '@shared/api/generated/api-models';

/** What the API answers to a request: its status and body. */
export interface MockResponse {
  readonly status: number;
  readonly body: unknown;
  /** Headers of the answer (`Retry-After`, `X-Sign-In-Attempts-Left`), as the contract names them. */
  readonly headers?: Readonly<Record<string, string>>;
}

/** What a mock reads of a request. */
export interface MockRequest {
  readonly body: unknown;
}

/** The answer of one operation of the contract to a request. */
export type MockHandler = (request: MockRequest) => MockResponse;

/** The mocks of one endpoint area, keyed by `<METHOD> <path>` as the contract writes them. */
export type MockRecord = Readonly<Record<string, MockHandler>>;

/** An error answer of the contract: the RFC 9457 problem. */
export function buildProblem(status: number, title: string, detail: string): MockResponse {
  const body: Problem = { title, status, detail };
  return { status, body };
}

/** An error answer that names the fields it refuses: the problem with its `errors` (409 and 422 of the contract). */
export function buildFieldProblem(
  status: number,
  title: string,
  errors: FieldProblem[]
): MockResponse {
  const body: Problem = { title, status, detail: errors[0]?.message, errors };
  return { status, body };
}
