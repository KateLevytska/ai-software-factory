import { describe, it, expect } from 'vitest';
import type { AppError } from '@core/errors/app-error.model';
import { AccountErrorKind } from '@shared/validators/account-error-kind.enum';
import { ACCOUNT_ERROR_TEXT } from '@shared/validators/account-validation.constants';
import { describeEmailRefusal } from './describe-email-refusal.util';

const buildError = (status: number, fields: Record<string, string>): AppError => ({
  status,
  message: 'English detail',
  rule: null,
  fieldErrors: fields,
  attemptsLeft: null,
  retryAfterSeconds: null,
});

describe('describeEmailRefusal', () => {
  it('F-24 AC-2: says an e-mail with an account is taken, with the value sent @BKG-AUTH-002', () => {
    const refusal = describeEmailRefusal(buildError(409, { email: 'x' }), 'a@hotel.ua');
    expect(refusal?.sentValue).toBe('a@hotel.ua');
    expect(refusal?.error.message).toBe(ACCOUNT_ERROR_TEXT[AccountErrorKind.EmailChangeTaken]);
    expect(refusal?.error.message).toBe('На цю пошту вже є обліковий запис — вкажіть іншу');
  });

  it('F-24 AC-2: says the format is wrong for a 422 at the e-mail @BKG-AUTH-002', () => {
    const refusal = describeEmailRefusal(buildError(422, { email: 'x' }), 'a@hotel');
    expect(refusal?.error.message).toBe(ACCOUNT_ERROR_TEXT[AccountErrorKind.EmailFormat]);
  });

  it('F-24 AC-2: gives none while nothing was sent or the failure names no e-mail', () => {
    expect(describeEmailRefusal(null, 'a@hotel.ua')).toBeNull();
    expect(describeEmailRefusal(buildError(409, { email: 'x' }), null)).toBeNull();
    expect(describeEmailRefusal(buildError(500, {}), 'a@hotel.ua')).toBeNull();
  });
});
