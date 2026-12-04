import { environment } from '@env/environment';

/** Whether a request goes to our API: only these carry the token and are refreshed (FE-HTTP-02). */
export function isApiUrl(url: string): boolean {
  return url.startsWith(environment.apiBaseUrl);
}
