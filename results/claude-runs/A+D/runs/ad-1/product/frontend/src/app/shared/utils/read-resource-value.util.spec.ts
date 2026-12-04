import { describe, it, expect } from 'vitest';
import { Resource, signal } from '@angular/core';
import { readResourceValue } from './read-resource-value.util';

describe('readResourceValue', () => {
  it('reads the value only when there is one', () => {
    const ready = { hasValue: () => true, value: signal(3) } as unknown as Resource<
      number | undefined
    >;
    const failed = {
      hasValue: () => false,
      value: () => {
        throw new Error('error state');
      },
    } as unknown as Resource<number | undefined>;
    expect(readResourceValue(ready)).toBe(3);
    expect(readResourceValue(failed)).toBeUndefined();
  });
});
