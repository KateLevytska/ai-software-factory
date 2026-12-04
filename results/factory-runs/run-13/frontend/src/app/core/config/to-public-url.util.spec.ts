import { describe, it, expect } from 'vitest';
import { toPublicUrl } from './to-public-url.util';

describe('toPublicUrl', () => {
  it('serves a file of frontend/public from the root', () => {
    expect(toPublicUrl('frontend/public/brand/logo.svg')).toBe('/brand/logo.svg');
  });

  it('keeps a path that is already a URL', () => {
    expect(toPublicUrl('/brand/logo.svg')).toBe('/brand/logo.svg');
  });
});
