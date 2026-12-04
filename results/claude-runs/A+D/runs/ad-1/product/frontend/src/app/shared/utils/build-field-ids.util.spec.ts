import { describe, it, expect } from 'vitest';
import { buildFieldIds } from './build-field-ids.util';

describe('buildFieldIds', () => {
  it('derives the hint and error ids from the input id', () => {
    expect(buildFieldIds('email')).toEqual({
      input: 'email',
      hint: 'email-hint',
      error: 'email-error',
    });
  });
});
