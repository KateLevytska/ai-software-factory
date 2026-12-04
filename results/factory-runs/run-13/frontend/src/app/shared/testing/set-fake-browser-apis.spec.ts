import { describe, it, expect } from 'vitest';
import { setFakeBrowserApis } from './set-fake-browser-apis';

describe('setFakeBrowserApis', () => {
  it('F-04 AC-2: answers that no media query matches and scrolls nothing', () => {
    setFakeBrowserApis();
    expect(window.matchMedia('(min-width: 1024px)').matches).toBe(false);
    expect(() => document.body.scrollIntoView()).not.toThrow();
    const query = window.matchMedia('(min-width: 1024px)');
    query.addEventListener('change', () => undefined);
    query.removeEventListener('change', () => undefined);
    query.addListener(() => undefined);
    query.removeListener(() => undefined);
    expect(query.media).toBe('(min-width: 1024px)');
    expect(query.onchange).toBeNull();
    expect(query.dispatchEvent(new Event('change'))).toBe(false);
  });
});
