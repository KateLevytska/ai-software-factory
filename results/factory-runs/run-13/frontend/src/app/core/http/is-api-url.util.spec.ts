import { describe, it, expect } from 'vitest';
import { environment } from '@env/environment';
import { isApiUrl } from './is-api-url.util';

describe('isApiUrl', () => {
  it('F-02 AC-4: tells our API from every other address', () => {
    expect(isApiUrl(`${environment.apiBaseUrl}/hotels`)).toBe(true);
    expect(isApiUrl('https://cdn.example.org/a.json')).toBe(false);
    expect(isApiUrl('/brand/logo.svg')).toBe(false);
  });
});
