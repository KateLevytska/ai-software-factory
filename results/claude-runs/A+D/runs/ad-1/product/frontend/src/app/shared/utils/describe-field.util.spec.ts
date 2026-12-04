import { describe, it, expect } from 'vitest';
import { buildFieldIds } from './build-field-ids.util';
import { describeField } from './describe-field.util';

describe('describeField', () => {
  const ids = buildFieldIds('email');

  it('names the hint and the shown errors', () => {
    expect(describeField(ids, true, true)).toBe('email-hint email-error');
  });

  it('is null when nothing describes the field', () => {
    expect(describeField(ids, false, false)).toBeNull();
  });
});
