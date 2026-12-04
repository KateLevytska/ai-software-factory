import type { AppError } from '@core/errors/app-error.model';

/**
 * What a form says of a failed save that no field explains (FE-ERR-03): the page's words for it, or
 * `fallback` when the server refused the save but named no field of the form; none while nothing failed.
 */
export function findSaveFailure(
  request: { readonly message: () => string | null; readonly error: () => AppError | null },
  refusalCount: number,
  fallback: string
): string | null {
  const message = request.message();
  if (message !== null) return message;
  return request.error() !== null && refusalCount === 0 ? fallback : null;
}
