import { describe, it, expect } from 'vitest';
import type { AppError } from '@core/errors/app-error.model';
import { ChangeRefusal } from '../models/change-refusal.enum';
import { findChangeRefusal } from './find-change-refusal.util';

const buildRefusal = (status: number, rule: string | null): AppError => ({
  status,
  message: '',
  rule,
  fieldErrors: {},
  attemptsLeft: null,
  retryAfterSeconds: null,
});

describe('findChangeRefusal', () => {
  it('F-31 AC-3: a 409 naming BKG-LC-002 is the closed window @BKG-LC-002', () => {
    expect(findChangeRefusal(buildRefusal(409, 'BKG-LC-002'))).toBe(ChangeRefusal.WindowClosed);
  });

  it('F-31 AC-3: any other 409 is a room taken meanwhile @BKG-INV-001', () => {
    expect(findChangeRefusal(buildRefusal(409, 'BKG-INV-001'))).toBe(ChangeRefusal.RoomTaken);
    expect(findChangeRefusal(buildRefusal(409, null))).toBe(ChangeRefusal.RoomTaken);
  });

  it('F-31 AC-3: another status is neither', () => {
    expect(findChangeRefusal(buildRefusal(500, null))).toBe(ChangeRefusal.Other);
  });
});
