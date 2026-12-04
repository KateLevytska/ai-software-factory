import { describe, it, expect } from 'vitest';
import { listErrorMessages } from './list-error-messages.util';

describe('listErrorMessages', () => {
  const errors = [{ kind: 'required', message: 'Enter your e-mail.' }, { kind: 'pattern' }];

  it('shows nothing before the field is touched', () => {
    expect(listErrorMessages(false, errors, 'Check this field.')).toEqual([]);
  });

  it('shows each message, and the fallback for an error without one', () => {
    expect(listErrorMessages(true, errors, 'Check this field.')).toEqual([
      'Enter your e-mail.',
      'Check this field.',
    ]);
  });
});
