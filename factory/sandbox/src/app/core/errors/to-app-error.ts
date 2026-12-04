import { HttpErrorResponse } from '@angular/common/http';
import { AppError } from './app-error.model';

export const GENERIC_ERROR_MESSAGE = 'Something went wrong. Please try again.';
export const NETWORK_ERROR_MESSAGE =
  'No connection to the server. Check your network and try again.';
/** Status of a failure that is not an HTTP answer at all. */
const NOT_HTTP = -1;
const NO_CONNECTION = 0;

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

/** An error some inner step (the session's refresh call) already mapped. */
const isAppError = (error: unknown): error is AppError =>
  isRecord(error) &&
  typeof error['status'] === 'number' &&
  typeof error['message'] === 'string' &&
  isRecord(error['fieldErrors']);

/** Maps any thrown value to AppError, reading the problem { detail, rule, errors[] } (FE-HTTP-04). */
export function toAppError(error: unknown): AppError {
  if (isAppError(error)) return error;
  if (!(error instanceof HttpErrorResponse))
    return { status: NOT_HTTP, message: GENERIC_ERROR_MESSAGE, rule: null, fieldErrors: {} };
  if (error.status === NO_CONNECTION)
    return { status: NO_CONNECTION, message: NETWORK_ERROR_MESSAGE, rule: null, fieldErrors: {} };

  const problem: Problem = isRecord(error.error) ? error.error : {};
  const items: unknown[] = Array.isArray(problem.errors) ? problem.errors : [];
  return {
    status: error.status,
    message: readText(problem.detail) ?? GENERIC_ERROR_MESSAGE,
    rule: readText(problem.rule),
    fieldErrors: Object.fromEntries(
      items.filter(isFieldError).map(item => [item.field, item.message])
    ),
  };
}
