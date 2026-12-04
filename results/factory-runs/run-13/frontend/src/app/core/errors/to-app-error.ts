import { HttpErrorResponse } from '@angular/common/http';
import { AppError } from './app-error.model';
import { ProblemHeader } from './problem-header.enum';

export const GENERIC_ERROR_MESSAGE = 'Something went wrong. Please try again.';
export const NETWORK_ERROR_MESSAGE =
  'No connection to the server. Check your network and try again.';
/** Status of a failure that is not an HTTP answer at all. */
const NOT_HTTP = -1;
const NO_CONNECTION = 0;
/** What an error without an HTTP answer has: no rule, no field and no number from a header. */
const NO_DETAILS: AppError = {
  status: NOT_HTTP,
  message: GENERIC_ERROR_MESSAGE,
  rule: null,
  fieldErrors: {},
  attemptsLeft: null,
  retryAfterSeconds: null,
};

/** The error body of the API contract: an RFC 9457 problem with the rule id and field errors. */
interface Problem {
  readonly detail?: unknown;
  readonly rule?: unknown;
  readonly errors?: unknown;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

const isFieldError = (item: unknown): item is { field: string; message: string } =>
  isRecord(item) && typeof item['field'] === 'string' && typeof item['message'] === 'string';

const readText = (value: unknown): string | null =>
  typeof value === 'string' && value ? value : null;

/** A header that holds a whole number (seconds, a count), else none. */
function readNumberHeader(error: HttpErrorResponse, name: ProblemHeader): number | null {
  const value = error.headers.get(name);
  return value !== null && /^\d+$/.test(value) ? Number(value) : null;
}

/** An error some inner step (the session's refresh call) already mapped. */
const isAppError = (error: unknown): error is AppError =>
  isRecord(error) &&
  typeof error['status'] === 'number' &&
  typeof error['message'] === 'string' &&
  isRecord(error['fieldErrors']);

/** Maps any thrown value to AppError, reading the problem { detail, rule, errors[] } (FE-HTTP-04). */
export function toAppError(error: unknown): AppError {
  if (isAppError(error)) return error;
  if (!(error instanceof HttpErrorResponse)) return { ...NO_DETAILS, status: NOT_HTTP };
  if (error.status === NO_CONNECTION)
    return { ...NO_DETAILS, status: NO_CONNECTION, message: NETWORK_ERROR_MESSAGE };

  const problem: Problem = isRecord(error.error) ? error.error : {};
  const items: unknown[] = Array.isArray(problem.errors) ? problem.errors : [];
  return {
    status: error.status,
    message: readText(problem.detail) ?? GENERIC_ERROR_MESSAGE,
    rule: readText(problem.rule),
    fieldErrors: Object.fromEntries(
      items.filter(isFieldError).map(item => [item.field, item.message])
    ),
    attemptsLeft: readNumberHeader(error, ProblemHeader.AttemptsLeft),
    retryAfterSeconds: readNumberHeader(error, ProblemHeader.RetryAfter),
  };
}
