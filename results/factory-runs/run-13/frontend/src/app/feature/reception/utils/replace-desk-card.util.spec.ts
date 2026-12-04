import { describe, it, expect } from 'vitest';
import { BookingStatus } from '@shared/api/generated/api-models';
import { buildDeskBooking } from '../testing/build-desk-booking';
import { toDeskCard } from './to-desk-card.util';
import { replaceDeskCard } from './replace-desk-card.util';

describe('replaceDeskCard', () => {
  const first = toDeskCard(buildDeskBooking({ id: 'b-1' }), 'uk-UA');
  const second = toDeskCard(buildDeskBooking({ id: 'b-2' }), 'uk-UA');

  it('F-30 AC-2: puts the answered card in its place and leaves the others and the counts alone @BKG-LC-001', () => {
    const answered = toDeskCard(
      buildDeskBooking({ id: 'b-2', status: BookingStatus.Confirmed, actions: [] }),
      'uk-UA'
    );
    const list = { items: [first, second], total: 9, pageCount: 2 };

    const next = replaceDeskCard(list, answered);

    expect(next.items).toEqual([first, answered]);
    expect(next.total).toBe(9);
    expect(next.pageCount).toBe(2);
    expect(list.items[1]).toBe(second);
  });
});
