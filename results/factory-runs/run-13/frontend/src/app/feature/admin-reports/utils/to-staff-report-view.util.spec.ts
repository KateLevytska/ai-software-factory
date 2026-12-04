import { describe, it, expect } from 'vitest';
import { toStaffReportView } from './to-staff-report-view.util';

describe('toStaffReportView', () => {
  const zero = {
    receptionistId: 'r',
    firstName: 'A',
    lastName: 'B',
    email: 'a@b.c',
    confirmed: 0,
    rejected: 0,
    callsRequested: 0,
    created: 0,
  };

  it("F-37 AC-3: keeps the API's empty flag whatever rows of zeros there are @BKG-RPT-001", () => {
    const view = toStaffReportView({ empty: true, items: [zero] });
    expect(view.empty).toBe(true);
    expect(view.rows).toHaveLength(1);
  });

  it('F-37 AC-1: names a receptionist by first and last name, else by e-mail', () => {
    const view = toStaffReportView({
      empty: false,
      items: [zero, { ...zero, receptionistId: 'q', firstName: null, lastName: null }],
    });
    expect(view.rows.map(row => row.name)).toEqual(['A B', 'a@b.c']);
  });
});
