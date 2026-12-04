import { describe, it, expect } from 'vitest';
import type { AppError } from '@core/errors/app-error.model';
import { describeFormRefusals } from './describe-form-refusals.util';

const TEXTS = { name: 'Вкажіть назву', price: 'Вкажіть ціну' };
const readSent = (field: 'name' | 'price') => `sent ${field}`;
const buildError = (fieldErrors: Record<string, string>): AppError => ({
  status: 422,
  message: 'x',
  rule: null,
  fieldErrors,
  attemptsLeft: null,
  retryAfterSeconds: null,
});

describe('describeFormRefusals', () => {
  it('F-35 AC-3: gives each refused field its own words and the value that was sent, never the server’s message', () => {
    const refusals = describeFormRefusals(
      buildError({ price: 'must be > 0', name: 'bad' }),
      TEXTS,
      readSent
    );

    expect(refusals).toEqual({
      name: { sentValue: 'sent name', error: { kind: 'name', message: 'Вкажіть назву' } },
      price: { sentValue: 'sent price', error: { kind: 'price', message: 'Вкажіть ціну' } },
    });
  });

  it('F-35 AC-3: a field the form does not have is not refused, and nothing sent or no error gives none', () => {
    expect(describeFormRefusals(buildError({ photoIds: 'x' }), TEXTS, readSent)).toEqual({});
    expect(describeFormRefusals(null, TEXTS, readSent)).toEqual({});
    expect(describeFormRefusals(buildError({ name: 'x' }), TEXTS, null)).toEqual({});
  });
});
