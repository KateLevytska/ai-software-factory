import {
  expect,
  type APIRequestContext,
  type APIResponse,
  type Page,
  type Route,
} from '@playwright/test';

/** The address of the API under test, with a trailing slash; throws when the suite has none. */
export function readApiUrl(): string {
  const url = process.env['API_URL'];
  if (!url) throw new Error('API_URL is not set');
  return url.endsWith('/') ? url : `${url}/`;
}

/** The origin of the web app (BASE_URL), the one a browser's requests to the API come from; throws when the suite has none. */
export function readBaseOrigin(): string {
  const url = process.env['BASE_URL'];
  if (!url) throw new Error('BASE_URL is not set');
  return new URL(url).origin;
}

export interface ApiRequest {
  method: string;
  path: string;
}

/**
 * Every request the page sends to the API, in order, whatever its method. The web app may name
 * the API's machine otherwise than API_URL does (`localhost` for `127.0.0.1`), so the API is
 * known by its scheme and port. Read it only after the page has visibly settled, never right
 * after the action.
 */
export function recordApiRequests(page: Page): ApiRequest[] {
  const requests: ApiRequest[] = [];
  page.on('request', request => {
    const url = new URL(request.url());
    if (isApiUrl(url)) requests.push({ method: request.method(), path: url.pathname });
  });
  return requests;
}

/** Whether an address is the API's: the web app may name its machine otherwise than API_URL does, so it is known by its scheme and port. */
export function isApiUrl(url: URL): boolean {
  const api = new URL(readApiUrl());
  return url.protocol === api.protocol && url.port === api.port;
}

/** The preflight a browser sends from the web app before `method` with a JSON or binary body and a token, answered as it is. */
export async function sendPreflight(
  api: APIRequestContext,
  path: string,
  method: string
): Promise<APIResponse> {
  return api.fetch(path, {
    method: 'OPTIONS',
    headers: {
      origin: readBaseOrigin(),
      'access-control-request-method': method,
      'access-control-request-headers': 'authorization,content-type',
    },
  });
}

/** A preflight is accepted when its status is below this (a 2xx). */
export const PREFLIGHT_OK_BELOW = 300;

/** What a preflight must grant the web app: its exact origin, the method, and the `authorization` and `content-type` headers. */
export function expectWebClientAllowed(response: APIResponse, method: string): void {
  const headers = response.headers();
  expect(headers['access-control-allow-origin']).toBe(readBaseOrigin());
  expect(headers['access-control-allow-methods']).toContain(method);
  const allowed = headers['access-control-allow-headers']?.toLowerCase() ?? '';
  expect(allowed).toContain('authorization');
  expect(allowed).toContain('content-type');
}

/** What a stubbed answer of the hotels list is: the request the page sent and the way to answer it. */
export type HotelsListHandler = (route: Route, call: number) => Promise<void>;

/**
 * Answers every request of the browser to `GET /hotels` (the API's list, not the page of the same
 * path on the web app) through `handler`, which gets the call's number from 1; returns how many
 * calls were made so far.
 */
export async function routeHotelsList(
  page: Page,
  handler: HotelsListHandler
): Promise<() => number> {
  const api = new URL(readApiUrl());
  let calls = 0;
  await page.route(
    url =>
      url.protocol === api.protocol && url.port === api.port && url.pathname === HOTELS_LIST_PATH,
    async route => {
      calls += 1;
      await handler(route, calls);
    }
  );
  return () => calls;
}

export const HOTELS_LIST_PATH = '/hotels';

const REQUEST_FAILURE_STATUS = 500;

/** Answers the page's next request that `matches` with a failure (the ones after it reach the API). */
export async function failNextRequest(page: Page, matches: (url: URL) => boolean): Promise<void> {
  await page.route(
    url => matches(url),
    route =>
      route.fulfill({
        status: REQUEST_FAILURE_STATUS,
        contentType: 'application/problem+json',
        body: JSON.stringify({ title: 'Internal Server Error', status: REQUEST_FAILURE_STATUS }),
      }),
    { times: 1 }
  );
}

/** Holds the page's next request that `matches` until the returned function is called. */
export async function lockNextRequest(
  page: Page,
  matches: (url: URL) => boolean
): Promise<() => void> {
  let release: () => void = () => undefined;
  const gate = new Promise<void>(resolve => {
    release = resolve;
  });
  await page.route(
    url => matches(url),
    async route => {
      await gate;
      await route.fallback();
    },
    { times: 1 }
  );
  return release;
}
