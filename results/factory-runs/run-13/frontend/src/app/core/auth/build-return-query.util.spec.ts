import { describe, it, expect } from 'vitest';
import { buildReturnQuery } from './build-return-query.util';

describe('buildReturnQuery', () => {
  it('F-16 AC-1: carries the page the visitor wanted to the other sign-in page', () => {
    expect(buildReturnQuery('/profile')).toEqual({ returnUrl: '/profile' });
  });

  it('F-16 AC-1: carries nothing when there is no such page', () => {
    expect(buildReturnQuery(undefined)).toEqual({});
    expect(buildReturnQuery('')).toEqual({});
  });
});
