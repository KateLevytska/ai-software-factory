import { describe, it, expect, beforeEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { BookingStatus } from '@shared/api/generated/api-models';
import { buildBooking } from '@shared/testing/build-booking';
import { toMyBookingCard } from '../../utils/to-my-booking-card.util';
import { MyBookingCard } from './my-booking-card';

describe('MyBookingCard', () => {
  let fixture: ComponentFixture<MyBookingCard>;
  let element: HTMLElement;

  const showBooking = async (status: BookingStatus = BookingStatus.Confirmed) => {
    fixture.componentRef.setInput(
      'booking',
      toMyBookingCard(buildBooking({ status }), PRODUCT_CONFIG.identity.locale)
    );
    await fixture.whenStable();
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MyBookingCard],
      providers: [provideRouter([])],
    }).compileComponents();
    fixture = TestBed.createComponent(MyBookingCard);
    element = fixture.nativeElement;
  });

  it('F-25 AC-2: shows the hotel, the place, the dates, the nights and guests in words, the state and the price', async () => {
    await showBooking();
    const text = element.textContent.replace(/\s+/g, ' ');
    expect(element.querySelector('h3')?.textContent.trim()).toBe('Forest Lodge');
    expect(text).toContain('Яремче, Україна');
    expect(text).toContain('3 ночі');
    expect(text).toContain('2 гості');
    expect(text).toContain('Підтверджено');
    expect(text).toContain('9 600');
    expect(element.querySelector('img')).not.toBeNull();
  });

  it('F-26 AC-1: offers «Деталі», «Змінити» and «Скасувати», each named after the hotel, when the API says the booking may be changed and cancelled @BKG-LC-002', async () => {
    await showBooking();
    const actions = [...element.querySelectorAll('button, a')];
    expect(actions.map(action => action.getAttribute('aria-label'))).toEqual([
      'Деталі Forest Lodge',
      'Змінити Forest Lodge',
      'Скасувати Forest Lodge',
    ]);
    expect(element.querySelector('a')?.getAttribute('href')).toBe('/profile/bookings/b-1/change');
  });

  it('F-26 AC-1: shows no change or cancel when the API says the booking may not be changed or cancelled @BKG-LC-002', async () => {
    fixture.componentRef.setInput(
      'booking',
      toMyBookingCard(
        buildBooking({ canChange: false, canCancel: false }),
        PRODUCT_CONFIG.identity.locale
      )
    );
    await fixture.whenStable();
    expect(
      [...element.querySelectorAll('button, a')].map(action => action.textContent.trim())
    ).toEqual(['Деталі']);
  });

  it('F-26 AC-5: reports the booking to cancel when «Скасувати» is pressed', async () => {
    await showBooking();
    const asked: string[] = [];
    fixture.componentInstance.cancelRequested.subscribe(id => asked.push(id));
    [...element.querySelectorAll('button')]
      .find(button => button.textContent.trim() === 'Скасувати')
      ?.click();
    expect(asked).toEqual(['b-1']);
  });

  it('F-25 AC-3: reports the booking whose details were asked when «Деталі» is pressed', async () => {
    await showBooking();
    const asked: string[] = [];
    fixture.componentInstance.detailsRequested.subscribe(id => asked.push(id));
    element.querySelector('button')?.click();
    expect(asked).toEqual(['b-1']);
  });
  it('F-27 AC-1: offers «Відгук» only on a booking that can be reviewed and asks the page to open it @BKG-REV-001', async () => {
    const requested: string[] = [];
    fixture.componentInstance.reviewRequested.subscribe(id => requested.push(id));
    fixture.componentRef.setInput(
      'booking',
      toMyBookingCard(
        buildBooking({ status: BookingStatus.Completed, canReview: true }),
        PRODUCT_CONFIG.identity.locale
      )
    );
    await fixture.whenStable();
    const action = element.querySelector(
      'button[aria-label="Відгук про Forest Lodge"]'
    ) as HTMLButtonElement;
    action.click();
    expect(requested).toEqual(['b-1']);
    expect(element.textContent).not.toContain('Відгук залишено');
  });

  it('F-27 AC-1: says «Відгук залишено» instead of the action once the booking has a review @BKG-REV-001', async () => {
    fixture.componentRef.setInput(
      'booking',
      toMyBookingCard(
        buildBooking({ status: BookingStatus.Completed, hasReview: true }),
        PRODUCT_CONFIG.identity.locale
      )
    );
    await fixture.whenStable();
    expect(element.textContent).toContain('Відгук залишено');
    expect(element.querySelector('button[aria-label^="Відгук про"]')).toBeNull();
  });
});
