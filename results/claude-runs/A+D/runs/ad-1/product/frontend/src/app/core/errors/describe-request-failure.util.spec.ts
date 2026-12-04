import { describe, expect, it } from 'vitest';
import { AppError } from './app-error.model';
import { describeRequestFailure } from './describe-request-failure.util';

const ERROR: AppError = {
  status: 409,
  message: 'Room taken (server detail)',
  rule: 'BKG-INV-001',
  fieldErrors: {},
};
const TEXTS = {
  byRule: { 'BKG-INV-001': 'Цей номер уже зайнятий.' },
  byStatus: { 409: 'Конфлікт.' },
  fallback: 'Не вдалося.',
};

describe('describeRequestFailure', () => {
  it("names the rule first, then the status, else the page's text — never the server's detail", () => {
    expect(describeRequestFailure(ERROR, TEXTS)).toBe('Цей номер уже зайнятий.');
    expect(describeRequestFailure({ ...ERROR, rule: null }, TEXTS)).toBe('Конфлікт.');
    expect(describeRequestFailure({ ...ERROR, rule: null, status: 500 }, TEXTS)).toBe(
      'Не вдалося.'
    );
  });

  it('shows the server words for the statuses the page names', () => {
    const error = { status: 401, message: 'Залишилось спроб: 3.', rule: null, fieldErrors: {} };
    expect(describeRequestFailure(error, { fallback: 'Помилка', serverWordsFor: [401] })).toBe(
      'Залишилось спроб: 3.'
    );
    expect(describeRequestFailure(error, { fallback: 'Помилка' })).toBe('Помилка');
  });
});
