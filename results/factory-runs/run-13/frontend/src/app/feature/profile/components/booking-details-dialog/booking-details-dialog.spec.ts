import { describe, it, expect, beforeEach } from 'vitest';
import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { BookingStatus } from '@shared/api/generated/api-models';
import { setFakeBrowserApis } from '@shared/testing/set-fake-browser-apis';
import { BookingDetailsView } from '../../models/booking-details-view.enum';
import type { MyBookingDetailsViewModel } from '../../models/my-bookings.model';
import { buildBooking } from '@shared/testing/build-booking';
import { toMyBookingDetails } from '../../utils/to-my-booking-details.util';
import { BookingDetailsDialog } from './booking-details-dialog';

@Component({
  imports: [BookingDetailsDialog],
  template: `<ht-booking-details-dialog
    [(open)]="open"
    [view]="view()"
    [booking]="booking()"
    (retried)="retries = retries + 1"
  />`,
})
class Host {
  readonly open = signal(true);
  readonly view = signal(BookingDetailsView.Loaded);
  readonly booking = signal<MyBookingDetailsViewModel | null>(null);
  retries = 0;
}

describe('BookingDetailsDialog', () => {
  let fixture: ComponentFixture<Host>;

  const readDialogText = () =>
    document.body.querySelector('[role="dialog"]')?.textContent.replace(/\s+/g, ' ') ?? '';
  const refresh = async () => {
    await fixture.whenStable();
    await new Promise(resolve => setTimeout(resolve));
    await fixture.whenStable();
  };
  const buildDetails = (overrides = {}) =>
    toMyBookingDetails(buildBooking(overrides), PRODUCT_CONFIG.identity.locale);

  beforeEach(async () => {
    setFakeBrowserApis();
    Object.defineProperty(HTMLElement.prototype, 'offsetParent', {
      configurable: true,
      get(this: HTMLElement) {
        return this.parentElement;
      },
    });
    await TestBed.configureTestingModule({ providers: [provideRouter([])] }).compileComponents();
    fixture = TestBed.createComponent(Host);
  });

  it('F-25 AC-3: shows the room, the stay, when it was made and the link to the hotel’s page', async () => {
    fixture.componentInstance.booking.set(buildDetails());
    await refresh();
    const text = readDialogText();
    expect(text).toContain('Бронювання в «Forest Lodge»');
    expect(text).toContain('Двомісний з балконом');
    expect(text).toContain('Разом за 3 ночі');
    expect(text).toContain('Створено');
    expect(document.body.querySelector('[role="dialog"] a')?.getAttribute('href')).toBe(
      '/hotels/h-1'
    );
  });

  it('F-25 AC-3: shows the reason of a rejected booking, and none for another state @BKG-LC-001', async () => {
    fixture.componentInstance.booking.set(
      buildDetails({ status: BookingStatus.Rejected, rejectionReason: 'номер закрито на ремонт' })
    );
    await refresh();
    expect(readDialogText()).toContain('Готель відхилив бронювання');
    expect(readDialogText()).toContain('Причина: номер закрито на ремонт');

    fixture.componentInstance.booking.set(buildDetails());
    await refresh();
    expect(readDialogText()).not.toContain('Причина');
  });

  it('F-25 AC-5: shows the loading state, with a status for assistive technology, while the booking is read', async () => {
    fixture.componentInstance.view.set(BookingDetailsView.Loading);
    await refresh();
    const status = document.body.querySelector('[role="dialog"] [role="status"]');
    expect(status?.textContent).toContain('Завантаження');
    expect(readDialogText()).not.toContain('Номер:');
  });

  it('F-25 AC-5: says the booking was not found, with no booking details, for another customer’s id @BKG-AUTH-001', async () => {
    fixture.componentInstance.view.set(BookingDetailsView.NotFound);
    await refresh();
    expect(readDialogText()).toContain('Бронювання не знайдено');
    expect(readDialogText()).toContain('Такого бронювання немає серед ваших');
    expect(readDialogText()).not.toContain('Номер:');
  });

  it('F-25 AC-5: offers a retry after a failed read, and «Закрити» closes the dialog', async () => {
    fixture.componentInstance.view.set(BookingDetailsView.Failed);
    await refresh();
    const buttons = [
      ...document.body.querySelectorAll<HTMLButtonElement>('[role="dialog"] button'),
    ];
    buttons.find(button => button.textContent.trim() === 'Повторити')?.click();
    expect(fixture.componentInstance.retries).toBe(1);

    buttons.find(button => button.textContent.trim() === 'Закрити')?.click();
    await refresh();
    expect(fixture.componentInstance.open()).toBe(false);
  });
});
