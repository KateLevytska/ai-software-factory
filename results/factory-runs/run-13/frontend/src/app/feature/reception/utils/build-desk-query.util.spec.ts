import { describe, it, expect } from 'vitest';
import { BookingStatus } from '@shared/api/generated/api-models';
import { EMPTY_DESK_CRITERIA } from '../models/desk-defaults.constants';
import { buildDeskQuery } from './build-desk-query.util';

describe('buildDeskQuery', () => {
  it('F-29 AC-2: the desk that asks nothing has an empty address', () => {
    expect(buildDeskQuery(EMPTY_DESK_CRITERIA)).toEqual({});
  });

  it('F-29 AC-2: only what differs is in the address, the states repeated', () => {
    expect(
      buildDeskQuery({
        ...EMPTY_DESK_CRITERIA,
        stay: { checkIn: '2026-12-04', checkOut: '2026-12-06' },
        statuses: [BookingStatus.Requested, BookingStatus.Confirmed],
        guest: 'Ол',
        page: 2,
      })
    ).toEqual({
      from: '2026-12-04',
      to: '2026-12-06',
      status: ['REQUESTED', 'CONFIRMED'],
      guest: 'Ол',
      page: 2,
    });
  });
});
