import { describe, it, expect } from 'vitest';
import type { AppError } from '@core/errors/app-error.model';
import { AccountErrorKind } from './account-error-kind.enum';
import { ACCOUNT_ERROR_TEXT } from './account-validation.constants';
import { describeFieldRefusals } from './describe-field-refusals.util';

const KINDS = {
  code: AccountErrorKind.CodeRefused,
  password: AccountErrorKind.PasswordRequirements,
};
const UNPROCESSABLE = 422;
const buildError = (fieldErrors: Record<string, string>): AppError => ({
  status: UNPROCESSABLE,
  message: 'English detail',
  rule: null,
  attemptsLeft: null,
  retryAfterSeconds: null,
  fieldErrors,
});

describe('describeFieldRefusals', () => {
  it('F-17 AC-3: gives a refused code the app’s own words and the value that was sent', () => {
    const refusals = describeFieldRefusals(
      buildError({ code: 'The code is wrong' }),
      { code: '000000', password: 'Hotel#2026' },
      KINDS
    );

    expect(refusals.code?.sentValue).toBe('000000');
    expect(refusals.code?.error.message).toBe(ACCOUNT_ERROR_TEXT[AccountErrorKind.CodeRefused]);
    expect(refusals.password).toBeUndefined();
  });

  it('F-17 AC-3 @BKG-AUTH-003: gives a refused password the requirements', () => {
    const refusals = describeFieldRefusals(
      buildError({ password: 'Too weak' }),
      { code: '123456', password: 'Hotel#2026' },
      KINDS
    );

    expect(refusals.password?.error.message).toBe(
      ACCOUNT_ERROR_TEXT[AccountErrorKind.PasswordRequirements]
    );
  });

  it('F-17 AC-3: gives nothing for a field the form does not have or did not send, or while nothing was sent', () => {
    expect(describeFieldRefusals(buildError({ email: 'x' }), { code: '123456' }, KINDS)).toEqual(
      {}
    );
    expect(describeFieldRefusals(buildError({ password: 'x' }), { code: '123456' }, KINDS)).toEqual(
      {}
    );
    expect(describeFieldRefusals(buildError({}), { code: '123456' }, KINDS)).toEqual({});
    expect(describeFieldRefusals(null, { code: '123456' }, KINDS)).toEqual({});
    expect(describeFieldRefusals(buildError({ code: 'x' }), null, KINDS)).toEqual({});
  });
});
