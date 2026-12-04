import { describe, it, expect } from 'vitest';
import { toHotelsReportView } from './to-hotels-report-view.util';

describe('toHotelsReportView', () => {
  it('F-37 AC-1: writes the mean rating with one decimal, and a dash without one @BKG-REV-001', () => {
    const row = {
      hotelId: 'h',
      name: 'H',
      bookingsCreated: 1,
      nights: 2,
      revenue: { amount: 10, currency: 'UAH' },
    };
    const view = toHotelsReportView(
      {
        empty: false,
        items: [
          { ...row, meanRating: 4 },
          { ...row, hotelId: 'g', meanRating: null },
        ],
      },
      'uk-UA'
    );
    expect(view.rows[0]?.cells[3]?.text).toBe('4,0');
    expect(view.rows[1]?.cells[3]).toEqual({ text: '—', muted: true });
  });
});
