import { describe, it, expect } from 'vitest';
import { listFailedFields } from './list-failed-fields.util';

const FIELDS = { checkIn: 'dates', checkOut: 'dates', guests: 'guests' } as const;

describe('listFailedFields', () => {
  it('F-19 AC-4: names the fields of a search a 422 refers to, once each, and drops the rest @BKG-INV-003', () => {
    expect(
      listFailedFields({ checkIn: 'x', checkOut: 'y', guests: 'z', sort: 'q' }, FIELDS)
    ).toEqual(['dates', 'guests']);
    expect(listFailedFields({ size: 'w' }, FIELDS)).toEqual([]);
  });
});
