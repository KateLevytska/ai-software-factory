import { describe, it, expect, beforeEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BookingStatus } from '@shared/models/booking-status.enum';
import { BookingStatusBadge } from './booking-status-badge';

describe('BookingStatusBadge (BKG-LC-001)', () => {
  let fixture: ComponentFixture<BookingStatusBadge>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [BookingStatusBadge] }).compileComponents();
    fixture = TestBed.createComponent(BookingStatusBadge);
  });

  const cases: [BookingStatus, string, string][] = [
    [BookingStatus.Confirmed, 'Confirmed', 'success'],
    [BookingStatus.InProgress, 'In progress', 'warning'],
    [BookingStatus.Completed, 'Completed', 'neutral'],
    [BookingStatus.Cancelled, 'Cancelled', 'error'],
  ];

  for (const [status, label, tone] of cases)
    it(`shows "${label}" with the ${tone} tone for ${status}`, async () => {
      fixture.componentRef.setInput('status', status);
      await fixture.whenStable();
      const badge: HTMLElement = (fixture.nativeElement as HTMLElement).querySelector('span')!;
      expect(badge.textContent?.trim()).toBe(label);
      expect(badge.dataset['tone']).toBe(tone);
    });
});
