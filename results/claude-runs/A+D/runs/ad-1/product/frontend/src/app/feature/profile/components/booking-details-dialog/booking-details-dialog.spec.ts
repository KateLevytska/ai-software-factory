import { describe, it, expect } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { BookingStatus } from '@shared/api/generated/api-models';
import { BOOKING } from '../../../../testing/booking-fixture';
import { BookingDetailsDialog } from './booking-details-dialog';

describe('BookingDetailsDialog', () => {
  it('F-07 AC-1: shows the booking with a rejection reason and a link to its hotel @BKG-LC-001', async () => {
    await TestBed.configureTestingModule({
      imports: [BookingDetailsDialog],
      providers: [provideRouter([])],
    }).compileComponents();
    const fixture = TestBed.createComponent(BookingDetailsDialog);
    fixture.componentRef.setInput('booking', {
      ...BOOKING,
      status: BookingStatus.Rejected,
      reason: 'Ремонт',
      decidedAt: '2027-03-01T12:00:00Z',
    });
    fixture.componentRef.setInput('visible', true);
    await fixture.whenStable();
    expect(document.body.textContent).toContain('Ремонт');
    expect(document.body.textContent).toContain('Forest Lodge');
    expect(document.body.querySelector('a[href="/hotels/h-1"]')).not.toBeNull();
  });
});
