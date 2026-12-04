import { describe, it, expect } from 'vitest';
import { BookingStatus } from '@shared/api/generated/api-models';
import { listKnownStatuses } from './list-known-statuses.util';

describe('listKnownStatuses', () => {
  it('F-29 AC-2: keeps the known states once, in order, and drops a stranger', () => {
    expect(listKnownStatuses(['CONFIRMED', 'WRONG', 'REQUESTED', 'CONFIRMED'])).toEqual([
      BookingStatus.Confirmed,
      BookingStatus.Requested,
    ]);
  });
});
