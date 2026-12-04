export type FieldErrors = Record<string, string>;

/** An error the API reports to the client: an HTTP status, a stable code and a message for people. */
export class AppError extends Error {
  readonly status: number;
  readonly code: string;
  readonly fields?: FieldErrors;

  constructor(status: number, code: string, message: string, fields?: FieldErrors) {
    super(message);
    this.status = status;
    this.code = code;
    this.fields = fields;
  }
}

export const badRequest = (message: string, code = 'BAD_REQUEST') => new AppError(400, code, message);
export const unauthorized = (message = 'Увійдіть, щоб продовжити') => new AppError(401, 'UNAUTHORIZED', message);
export const forbidden = (message = 'Недостатньо прав для цієї дії') => new AppError(403, 'FORBIDDEN', message);
export const notFound = (message = 'Не знайдено') => new AppError(404, 'NOT_FOUND', message);
export const conflict = (code: string, message: string) => new AppError(409, code, message);
export const invalid = (fields: FieldErrors, message = 'Перевірте введені дані') =>
  new AppError(422, 'VALIDATION_FAILED', message, fields);
