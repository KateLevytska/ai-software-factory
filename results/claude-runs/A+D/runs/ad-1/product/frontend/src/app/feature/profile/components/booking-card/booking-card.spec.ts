import { describe, it, expect } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { BookingStatus } from '@shared/api/generated/api-models';
import { BOOKING } from '../../../../testing/booking-fixture';
import { MY_BOOKINGS_TEXT } from '../../models/profile.constants';
import { BookingCard } from './booking-card';

async function render(booking = BOOKING): Promise<HTMLElement> {
  await TestBed.configureTestingModule({ imports: [BookingCard] }).compileComponents();
  const fixture = TestBed.createComponent(BookingCard);
  fixture.componentRef.setInput('booking', booking);
  await fixture.whenStable();
  return fixture.nativeElement;
}

const listLabels = (element: HTMLElement) =>
  [...element.querySelectorAll('button')].map(button => button.textContent?.trim());

describe('BookingCard', () => {
  it('F-07 AC-1: a changeable booking offers change and cancel @BKG-LC-002', async () => {
    expect(listLabels(await render())).toEqual([
      MY_BOOKINGS_TEXT.details,
      MY_BOOKINGS_TEXT.change,
      MY_BOOKINGS_TEXT.cancel,
    ]);
  });

  it('F-07 AC-1: a booking past the window offers only its details @BKG-LC-002', async () => {
    expect(
      listLabels(await render({ ...BOOKING, status: BookingStatus.Confirmed, canChange: false }))
    ).toEqual([MY_BOOKINGS_TEXT.details]);
  });

  it('F-07 AC-3: a completed stay offers a review, then says it was left @BKG-REV-001', async () => {
    const completed = {
      ...BOOKING,
      status: BookingStatus.Completed,
      canChange: false,
      canReview: true,
    };
    expect(listLabels(await render(completed))).toContain(MY_BOOKINGS_TEXT.review);
    TestBed.resetTestingModule();
    const element = await render({ ...completed, canReview: false, hasReview: true });
    expect(listLabels(element)).not.toContain(MY_BOOKINGS_TEXT.review);
    expect(element.textContent).toContain(MY_BOOKINGS_TEXT.reviewLeft);
  });
});
