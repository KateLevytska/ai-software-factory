import { describe, it, expect } from 'vitest';
import type { AppError } from '@core/errors/app-error.model';
import { AccountErrorKind } from '@shared/validators/account-error-kind.enum';
import { ACCOUNT_ERROR_TEXT } from '@shared/validators/account-validation.constants';
import { describeRegisterRefusals } from './describe-register-refusals.util';

const SENT = {
  firstName: 'Олена',
  lastName: 'Іваненко',
  email: 'olena@mail.com',
  password: 'Hotel#2026',
};
const buildRefusal = (field: keyof typeof SENT, kind: AccountErrorKind) => ({
  sentValue: SENT[field],
  error: { kind, message: ACCOUNT_ERROR_TEXT[kind] },
});

const buildError = (status: number, fieldErrors: Record<string, string> = {}): AppError => ({
  status,
  message: 'detail',
  rule: null,
  fieldErrors,
  attemptsLeft: null,
  retryAfterSeconds: null,
});

describe('describeRegisterRefusals', () => {
  it('F-16 AC-3: an e-mail that has an account (409) is refused at the e-mail with its own text', () => {
    expect(describeRegisterRefusals(buildError(409, { email: 'taken' }), SENT)).toEqual({
      email: buildRefusal('email', AccountErrorKind.EmailTaken),
    });
  });

  it('F-16 AC-2 @BKG-AUTH-002 @BKG-AUTH-003: each field a 422 names is refused at that field with the text of its kind', () => {
    expect(
      describeRegisterRefusals(
        buildError(422, { email: 'x', password: 'x', firstName: 'x', lastName: 'x' }),
        SENT
      )
    ).toEqual({
      email: buildRefusal('email', AccountErrorKind.EmailFormat),
      password: buildRefusal('password', AccountErrorKind.PasswordRequirements),
      firstName: buildRefusal('firstName', AccountErrorKind.FirstNameFormat),
      lastName: buildRefusal('lastName', AccountErrorKind.LastNameFormat),
    });
  });

  it('F-16 AC-2: names nothing when the failure names no field of the form, or when nothing failed', () => {
    expect(describeRegisterRefusals(buildError(422, { photo: 'x' }), SENT)).toEqual({});
    expect(describeRegisterRefusals(buildError(500), SENT)).toEqual({});
    expect(describeRegisterRefusals(null, SENT)).toEqual({});
  });
});
