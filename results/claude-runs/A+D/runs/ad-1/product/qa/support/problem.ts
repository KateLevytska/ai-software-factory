// The problem details the API answers a refused request with (RFC 9457): its rule and fields.
import type { APIResponse } from '@playwright/test';

interface FieldError {
  readonly field: string;
  readonly message: string;
}

export interface Problem {
  readonly status: number;
  readonly rule?: string;
  readonly detail?: string;
  readonly errors?: readonly FieldError[];
}

/** The body of a refused request. */
export async function readProblem(response: APIResponse): Promise<Problem> {
  return (await response.json()) as Problem;
}

/** The fields a refused request names, in order. */
export async function listProblemFields(response: APIResponse): Promise<string[]> {
  const problem = await readProblem(response);
  return (problem.errors ?? []).map(error => error.field);
}
