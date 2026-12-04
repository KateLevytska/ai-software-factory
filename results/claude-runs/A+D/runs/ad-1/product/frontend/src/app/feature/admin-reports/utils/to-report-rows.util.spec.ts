import { describe, it, expect } from 'vitest';
import { toReportRows } from './to-report-rows.util';

describe('toReportRows', () => {
  it('F-11 AC-2: formats a hotel’s revenue and mean rating @BKG-RPT-001', () => {
    const [row] = toReportRows({
      empty: false,
      rows: [
        {
          hotelId: 'h-1',
          hotel: 'Опера',
          city: 'Львів',
          bookings: 3,
          nights: 7,
          revenue: '21000.00',
          currency: 'UAH',
          meanRating: 4.25,
        },
      ],
    });
    expect(row).toMatchObject({ id: 'h-1', hotel: 'Опера', bookings: 3, rating: '4.3' });
    expect(String(row['revenue'])).toMatch(/21\s?000/);
  });

  it('F-11 AC-3: keeps a receptionist’s counts and names a missing hotel @BKG-RPT-001', () => {
    const [row] = toReportRows({
      empty: false,
      rows: [
        {
          receptionistId: 's-1',
          receptionist: 'Олена',
          email: 'o@mail.com',
          hotel: null,
          confirmed: 2,
          rejected: 1,
          callRequested: 0,
          createdForGuests: 4,
        },
      ],
    });
    expect(row).toMatchObject({ id: 's-1', confirmed: 2, createdForGuests: 4, hotel: '—' });
  });
});
