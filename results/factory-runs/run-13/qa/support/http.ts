import type { APIResponse } from '@playwright/test';

export enum HttpStatus {
  Ok = 200,
  Created = 201,
  NoContent = 204,
  Unauthorized = 401,
  Forbidden = 403,
  NotFound = 404,
  Conflict = 409,
  Unprocessable = 422,
  TooManyRequests = 429,
  InternalServerError = 500,
  PayloadTooLarge = 413,
}

export interface FieldProblem {
  field: string;
  message: string;
}

/** The body of every error (RFC 9457), as the contract defines it. */
export interface Problem {
  title: string;
  status: number;
  detail?: string;
  rule?: string;
  errors?: FieldProblem[];
}

/** The problem an error response carries. */
export async function readProblem(response: APIResponse): Promise<Problem> {
  return (await response.json()) as Problem;
}

/** The names of the fields a problem blames. */
export function listProblemFields(problem: Problem): string[] {
  return (problem.errors ?? []).map(error => error.field);
}

/** The header of a request made with an access token. */
export function buildBearer(accessToken: string): Record<string, string> {
  return { authorization: `Bearer ${accessToken}` };
}

/** The header of a request made with an access token, or none when the caller has no token (no session). */
export function buildOptionalBearer(accessToken: string | undefined): Record<string, string> {
  return accessToken === undefined ? {} : buildBearer(accessToken);
}

/** Whether a response has the status (the response's number against the enum's member). */
export function hasStatus(response: APIResponse, expected: HttpStatus): boolean {
  return (response.status() as HttpStatus) === expected;
}
