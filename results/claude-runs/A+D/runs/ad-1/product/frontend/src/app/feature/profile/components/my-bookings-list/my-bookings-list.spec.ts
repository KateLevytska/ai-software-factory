import { describe, it, expect } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { Booking } from '@shared/api/generated/api-models';
import { LoadStatus } from '@shared/models/load-status.enum';
import { BOOKING } from '../../../../testing/booking-fixture';
import { MY_BOOKINGS_TEXT } from '../../models/profile.constants';
import { MyBookingsList } from './my-bookings-list';

describe('MyBookingsList', () => {
  it('F-07 AC-1: shows each state of the list and passes a card action on', async () => {
    await TestBed.configureTestingModule({ imports: [MyBookingsList] }).compileComponents();
    const fixture = TestBed.createComponent(MyBookingsList);
    const element: HTMLElement = fixture.nativeElement;
    fixture.componentRef.setInput('status', LoadStatus.Empty);
    await fixture.whenStable();
    expect(element.textContent).toContain(MY_BOOKINGS_TEXT.empty);
    fixture.componentRef.setInput('status', LoadStatus.Failed);
    await fixture.whenStable();
    expect(element.textContent).toContain(MY_BOOKINGS_TEXT.failed);
    const opened: Booking[] = [];
    fixture.componentInstance.detailsRequested.subscribe(booking => opened.push(booking));
    fixture.componentRef.setInput('status', LoadStatus.Ready);
    fixture.componentRef.setInput('items', [BOOKING]);
    await fixture.whenStable();
    [...element.querySelectorAll('button')]
      .find(button => button.textContent?.trim() === MY_BOOKINGS_TEXT.details)
      ?.click();
    expect(opened).toEqual([BOOKING]);
  });
});
