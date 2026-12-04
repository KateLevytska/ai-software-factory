import { describe, it, expect } from 'vitest';
import type { AppError } from '@core/errors/app-error.model';
import { describeSignInFailure } from './describe-sign-in-failure.util';

const ERROR: AppError = {
  status: 500,
  message: 'stack trace of the server',
  rule: null,
  fieldErrors: {},
  attemptsLeft: null,
  retryAfterSeconds: null,
};

describe('describeSignInFailure', () => {
  it('F-14 AC-3: says one message for wrong credentials with the attempts left, never the server words', () => {
    expect(describeSignInFailure({ ...ERROR, status: 401, attemptsLeft: 3 })).toEqual({
      title: 'Невірна пошта або пароль',
      text: 'Залишилось спроб: 3',
    });
    expect(describeSignInFailure({ ...ERROR, status: 401 })?.text).toBe(
      'Перевірте дані й спробуйте ще раз.'
    );
  });

  it('F-14 AC-3: says how many minutes to wait when sign-in is locked, rounding a part of a minute up', () => {
    const describeLocked = (retryAfterSeconds: number | null) =>
      describeSignInFailure({ ...ERROR, status: 429, retryAfterSeconds })?.text;
    expect(describeLocked(600)).toBe('Забагато невдалих спроб. Спробуйте знову через 10 хв.');
    expect(describeLocked(61)).toContain('через 2 хв.');
    expect(describeLocked(5)).toContain('через 1 хв.');
    expect(describeLocked(null)).toBe('Забагато невдалих спроб. Спробуйте трохи пізніше.');
  });

  it('F-14 AC-3: says one message for any other failure that the entered data is kept', () => {
    for (const status of [0, 500]) {
      expect(describeSignInFailure({ ...ERROR, status })).toEqual({
        title: 'Не вдалося увійти',
        text: "Запит не виконано. Перевірте з'єднання й спробуйте ще раз — введені дані збережено.",
      });
    }
  });

  it('F-16 AC-5: gives no alert for an unconfirmed e-mail (403): the page opens the code step instead', () => {
    expect(describeSignInFailure({ ...ERROR, status: 403 })).toBeNull();
  });

  it('F-14 AC-3: gives no alert for no failure, nor for a refusal that names its fields', () => {
    expect(describeSignInFailure(null)).toBeNull();
    expect(
      describeSignInFailure({ ...ERROR, status: 422, fieldErrors: { email: 'Invalid' } })
    ).toBeNull();
  });
});
