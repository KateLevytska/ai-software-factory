import { describe, it, expect } from 'vitest';
import { describeFieldErrors } from './describe-field-errors.util';

describe('describeFieldErrors', () => {
  it('F-09 AC-2: says each refused field in the page’s words @BKG-RES-003', () => {
    const words = { mapLink: 'Посилання не читається.', timeZone: 'Оберіть пояс.' };
    expect(describeFieldErrors({ mapLink: 'unreadable' }, words)).toBe('Посилання не читається.');
    expect(describeFieldErrors({ mapLink: 'x', timeZone: 'y' }, words)).toBe(
      'Посилання не читається. Оберіть пояс.'
    );
    expect(describeFieldErrors({}, words)).toBeNull();
  });
});
