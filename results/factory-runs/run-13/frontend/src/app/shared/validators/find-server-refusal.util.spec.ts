import { describe, it, expect } from 'vitest';
import { AccountErrorKind } from './account-error-kind.enum';
import { ACCOUNT_ERROR_TEXT } from './account-validation.constants';
import { findServerRefusal } from './find-server-refusal.util';

describe('findServerRefusal', () => {
  it('F-16 AC-3: gives the value that was sent and the app’s own words for the kind refused', () => {
    expect(findServerRefusal('olena@mail.com', AccountErrorKind.EmailTaken)).toEqual({
      sentValue: 'olena@mail.com',
      error: {
        kind: AccountErrorKind.EmailTaken,
        message: ACCOUNT_ERROR_TEXT[AccountErrorKind.EmailTaken],
      },
    });
  });

  it('F-16 AC-3: gives nothing before a request was sent or when nothing was refused', () => {
    expect(findServerRefusal(undefined, AccountErrorKind.EmailTaken)).toBeNull();
    expect(findServerRefusal('olena@mail.com', undefined)).toBeNull();
  });
});
