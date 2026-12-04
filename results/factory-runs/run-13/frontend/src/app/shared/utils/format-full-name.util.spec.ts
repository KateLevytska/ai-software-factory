import { describe, it, expect } from 'vitest';
import { formatFullName } from './format-full-name.util';

describe('formatFullName', () => {
  it('F-29 AC-1: joins the first and the last name with one space', () => {
    expect(formatFullName({ firstName: 'Олена', lastName: 'Коваль' })).toBe('Олена Коваль');
  });
});
