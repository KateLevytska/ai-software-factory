import { describe, it, expect } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { BookingStatus } from '@shared/api/generated/api-models';
import { BOOKING_STATUS_LOOK } from '@shared/models/booking-status.constants';
import { StatusBadge } from './status-badge';

describe('StatusBadge', () => {
  it.each(Object.values(BookingStatus))(
    'F-07 AC-1: shows the state %s in words @BKG-LC-001',
    async status => {
      await TestBed.configureTestingModule({ imports: [StatusBadge] }).compileComponents();
      const fixture = TestBed.createComponent(StatusBadge);
      fixture.componentRef.setInput('status', status);
      fixture.componentRef.setInput('reason', status === BookingStatus.Rejected ? 'Ремонт' : null);
      await fixture.whenStable();
      const badge: HTMLElement = fixture.nativeElement.querySelector('span');
      expect(badge.textContent?.trim()).toBe(BOOKING_STATUS_LOOK[status].label);
      expect(badge.getAttribute('title')).toBe(status === BookingStatus.Rejected ? 'Ремонт' : null);
    }
  );
});
