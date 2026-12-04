// The requests a page sent to the API, every method (QA-UI-04): read after the page settled.
import type { Page } from '@playwright/test';
import { readApiUrl } from './fixtures.ts';

/** Starts recording the page's requests to the API's origin. */
export function recordApiRequests(page: Page): string[] {
  const apiOrigin = new URL(readApiUrl()).origin;
  const requests: string[] = [];
  page.on('request', request => {
    if (new URL(request.url()).origin === apiOrigin)
      requests.push(`${request.method()} ${request.url()}`);
  });
  return requests;
}
