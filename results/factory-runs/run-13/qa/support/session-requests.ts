import type { Page } from '@playwright/test';
import { HttpStatus } from './http.ts';
import { isApiUrl } from './network.ts';

/** The paths of the API requests the API answered 401, as they come. */
export function recordUnauthorized(page: Page): string[] {
  const paths: string[] = [];
  page.on('response', response => {
    const url = new URL(response.url());
    if (isApiUrl(url) && (response.status() as HttpStatus) === HttpStatus.Unauthorized)
      paths.push(url.pathname);
  });
  return paths;
}
