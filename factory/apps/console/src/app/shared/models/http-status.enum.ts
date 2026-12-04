/** HTTP status codes the console reacts to (FE-CQ-12). */
export enum HttpStatus {
  NotFound = 404,
}

/** Statuses come in classes of a hundred: 2xx success, 4xx client error, 5xx server error. */
export const HTTP_STATUS_CLASS_SIZE = 100;
export const SERVER_ERROR_CLASS = 5;
