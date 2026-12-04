import { describe, it, expect } from 'vitest';
import { HttpErrorResponse } from '@angular/common/http';
import { GENERIC_ERROR_MESSAGE, NETWORK_ERROR_MESSAGE, toAppError } from './to-app-error';

describe('toAppError', () => {
  it('reads detail, rule and field errors from the problem', () => {
    const error = new HttpErrorResponse({
      status: 422,
      error: {
        type: 'about:blank',
        title: 'RuleViolation',
        status: 422,
        detail: 'A stay can last up to 30 nights.',
        rule: 'BKG-INV-003',
        errors: [{ field: 'checkOut', message: 'Too late' }, { bad: 1 }],
      },
    });
    expect(toAppError(error)).toEqual({
      status: 422,
      message: 'A stay can last up to 30 nights.',
      rule: 'BKG-INV-003',
      fieldErrors: { checkOut: 'Too late' },
    });
  });

  it('keeps an error that is already an AppError', () => {
    const mapped = { status: 401, message: 'Sign in first.', rule: null, fieldErrors: {} };
    expect(toAppError(mapped)).toBe(mapped);
  });

  it('reports network failures', () => {
    expect(toAppError(new HttpErrorResponse({ status: 0 })).message).toBe(NETWORK_ERROR_MESSAGE);
  });

  it('falls back to a generic message without leaking details', () => {
    expect(toAppError(new HttpErrorResponse({ status: 500, error: 'stack trace' })).message).toBe(
      GENERIC_ERROR_MESSAGE
    );
    expect(toAppError(new Error('boom'))).toEqual({
      status: -1,
      message: GENERIC_ERROR_MESSAGE,
      rule: null,
      fieldErrors: {},
    });
  });
});
