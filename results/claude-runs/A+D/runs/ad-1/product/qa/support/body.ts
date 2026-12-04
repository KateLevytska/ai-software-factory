// The JSON bodies the suites read, typed as far as a test reads into them.
import type { APIResponse } from '@playwright/test';

/** A body whose fields a test compares as a whole or one by one. */
export interface Body {
  readonly [field: string]: unknown;
}

/** A list the API answers: its items and, for a page, the total. */
export interface Listed {
  readonly items: readonly Body[];
  readonly total: number;
  readonly [field: string]: unknown;
}

/** A session the sign-in, the registration or a refresh answers. */
export interface SessionBody {
  readonly accessToken: string;
  readonly refreshToken: string;
  readonly user: { readonly id: string; readonly role: string; readonly email: string };
}

/** The JSON body of a response. */
export async function readBody<T = Body>(response: APIResponse): Promise<T> {
  return (await response.json()) as T;
}

/** The ids of a list's items, in order. */
export function listIds(list: Listed): unknown[] {
  return list.items.map(item => item['id']);
}
