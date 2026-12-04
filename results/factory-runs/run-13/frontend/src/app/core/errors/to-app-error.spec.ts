import { describe, it, expect } from 'vitest';
import { HttpErrorResponse, HttpHeaders } from '@angular/common/http';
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
      attemptsLeft: null,
      retryAfterSeconds: null,
    });
  });

  it('F-14 AC-3: reads the attempts left of a 401 and the seconds to wait of a 429 from their headers', () => {
    const wrong = toAppError(
      new HttpErrorResponse({
        status: 401,
        headers: new HttpHeaders({ 'X-Sign-In-Attempts-Left': '3' }),
        error: { title: 'Unauthorized', status: 401 },
      })
    );
    const locked = toAppError(
      new HttpErrorResponse({
        status: 429,
        headers: new HttpHeaders({ 'Retry-After': '600' }),
        error: { title: 'Too many requests', status: 429 },
      })
    );
    expect([wrong.attemptsLeft, wrong.retryAfterSeconds]).toEqual([3, null]);
    expect([locked.attemptsLeft, locked.retryAfterSeconds]).toEqual([null, 600]);
  });

  it('F-14 AC-3: ignores a header that is not a whole number', () => {
    const error = toAppError(
      new HttpErrorResponse({
        status: 429,
        headers: new HttpHeaders({ 'Retry-After': 'Wed, 21 Oct 2026 07:28:00 GMT' }),
      })
    );
    expect(error.retryAfterSeconds).toBeNull();
  });

  it('keeps an error that is already an AppError', () => {
    const mapped = {
      status: 401,
      message: 'Sign in first.',
      rule: null,
      fieldErrors: {},
      attemptsLeft: null,
      retryAfterSeconds: null,
    };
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
      attemptsLeft: null,
      retryAfterSeconds: null,
    });
  });
});
