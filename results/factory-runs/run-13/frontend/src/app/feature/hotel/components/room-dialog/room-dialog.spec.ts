import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { setFakeBrowserApis } from '@shared/testing/set-fake-browser-apis';
import { DIALOG_TEXT } from '@shared/ui/dialog/dialog.constants';
import { ACCOUNT_ERROR_TEXT } from '@shared/validators/account-validation.constants';
import { AccountErrorKind } from '@shared/validators/account-error-kind.enum';
import { buildAccountError } from '@shared/validators/build-account-error.util';
import type { ServerRefusal } from '@shared/validators/validate-server-refusal.validator';
import { BookingStep } from '../../models/booking-step.enum';
import { ROOM_BOOKING_TEXT } from '../../models/room-booking.constants';
import type { RoomSelection } from '../../models/rooms.model';
import { buildRoomOffer, buildRoomPage } from '@shared/testing/build-room-offer';
import { toRoomOffers } from '@shared/utils/to-room-offers.util';
import { RoomDialog } from './room-dialog';

const [ROOM] = toRoomOffers(
  buildRoomPage([buildRoomOffer({ description: 'Тиха кімната з видом на ліс.' })]),
  PRODUCT_CONFIG.identity.locale
).items;
const SELECTION: RoomSelection = {
  room: ROOM!,
  stay: { checkIn: '2026-12-10', checkOut: '2026-12-13' },
  guests: 2,
};
const RETURN_URL = '/hotels/h-1?checkIn=2026-12-10';

@Component({
  imports: [RoomDialog],
  template: `<ht-room-dialog
    [step]="step()"
    [selection]="selection"
    checkInTime="14:00"
    [busy]="busy()"
    [refusals]="refusals()"
    [failure]="failure()"
    [returnQuery]="returnQuery"
    (bookRequested)="events.push('book')"
    (phoneGiven)="events.push('phone ' + $event)"
    (backRequested)="events.push('back')"
    (retryRequested)="events.push('retry')"
    (closed)="events.push('closed')"
  />`,
})
class Host {
  readonly step = signal(BookingStep.Room);
  readonly busy = signal(false);
  readonly refusals = signal<Partial<Record<'phone', ServerRefusal>>>({});
  readonly failure = signal<string | null>(null);
  readonly selection = SELECTION;
  readonly returnQuery = { returnUrl: RETURN_URL };
  readonly events: string[] = [];
}

describe('RoomDialog', () => {
  let fixture: ComponentFixture<Host>;

  const readDialog = (): HTMLElement =>
    document.body.querySelector('[role="dialog"]') as HTMLElement;
  const readFooter = (): HTMLElement[] =>
    [...readDialog().querySelectorAll<HTMLElement>('button, a')].filter(
      element =>
        element.getAttribute('aria-label') !== DIALOG_TEXT.close &&
        !element.closest('ht-room-details')
    );
  const readFooterNames = (): (string | undefined)[] =>
    readFooter().map(element => element.textContent?.trim());
  const findFooter = (name: string): HTMLElement | undefined =>
    readFooter().find(element => element.textContent?.trim() === name);

  async function show(step: BookingStep): Promise<void> {
    fixture.componentInstance.step.set(step);
    await waitUntilSettled();
  }

  async function waitUntilSettled(): Promise<void> {
    await fixture.whenStable();
    await new Promise(resolve => setTimeout(resolve));
    await fixture.whenStable();
  }

  beforeEach(async () => {
    setFakeBrowserApis();
    await TestBed.configureTestingModule({ providers: [provideRouter([])] }).compileComponents();
    fixture = TestBed.createComponent(Host);
    await waitUntilSettled();
  });

  afterEach(() => {
    fixture.destroy();
    document.body.querySelectorAll('[role="dialog"]').forEach(node => node.parentElement?.remove());
  });

  it('F-22 AC-1: the room’s dialog is headed by the room and shows its photos, facts, description, the stay and its price, with «Забронювати»', () => {
    expect(readDialog().querySelector('h2')?.textContent).toContain(ROOM!.name);
    const text = readDialog().textContent ?? '';
    for (const part of [
      'Двомісний',
      'Тиха кімната',
      'Заїзд',
      'з 14:00',
      'За ніч',
      'Разом за 3 ночі',
    ])
      expect(text).toContain(part);
    expect(readDialog().querySelectorAll('ht-room-photos li button')).toHaveLength(1);
    expect(readFooterNames()).toEqual([ROOM_BOOKING_TEXT.book]);
  });

  it('F-22 AC-1: «Забронювати» says the person asked to book; the busy button sends nothing twice @BKG-INV-001', async () => {
    findFooter(ROOM_BOOKING_TEXT.book)?.click();
    expect(fixture.componentInstance.events).toEqual(['book']);

    fixture.componentInstance.busy.set(true);
    await waitUntilSettled();
    const button = findFooter(ROOM_BOOKING_TEXT.book) as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    expect(button.getAttribute('aria-busy')).toBe('true');
  });

  it('F-22 AC-5: the details of a receptionist or an admin have «Закрити» and no booking action @BKG-AUTH-001', async () => {
    await show(BookingStep.Details);
    expect(readFooterNames()).toEqual([ROOM_BOOKING_TEXT.close]);
    findFooter(ROOM_BOOKING_TEXT.close)?.click();
    expect(fixture.componentInstance.events).toEqual(['closed']);
  });

  it('F-22 AC-2: a visitor is offered «Увійти», «Зареєструватися» and «Головна», and the first two bring them back to the same hotel and stay @BKG-AUTH-001', async () => {
    await show(BookingStep.SignIn);
    expect(readDialog().querySelector('h2')?.textContent).toBe(ROOM_BOOKING_TEXT.signInTitle);
    expect(readFooterNames()).toEqual([
      ROOM_BOOKING_TEXT.home,
      ROOM_BOOKING_TEXT.register,
      ROOM_BOOKING_TEXT.signIn,
    ]);
    const query = `returnUrl=${encodeURIComponent(RETURN_URL)}`;
    expect(findFooter(ROOM_BOOKING_TEXT.signIn)?.getAttribute('href')).toBe(`/login?${query}`);
    expect(findFooter(ROOM_BOOKING_TEXT.register)?.getAttribute('href')).toBe(`/register?${query}`);
    expect(findFooter(ROOM_BOOKING_TEXT.home)?.getAttribute('href')).toBe('/');
  });

  it('F-22 AC-3: a phone outside the format shows its error at the field, the action is off and nothing is given', async () => {
    await show(BookingStep.Phone);
    const field = readDialog().querySelector('input[type="tel"]') as HTMLInputElement;
    field.value = '12345';
    field.dispatchEvent(new Event('input'));
    field.dispatchEvent(new Event('blur'));
    await waitUntilSettled();

    expect(readDialog().textContent).toContain(ACCOUNT_ERROR_TEXT[AccountErrorKind.PhoneFormat]);
    expect(field.getAttribute('aria-invalid')).toBe('true');
    const book = findFooter(ROOM_BOOKING_TEXT.book) as HTMLButtonElement;
    expect(book.disabled).toBe(true);
    book.click();
    expect(fixture.componentInstance.events).toEqual([]);
  });

  it('F-22 AC-3: a valid phone is given with «Забронювати», and «Назад» returns to the room', async () => {
    await show(BookingStep.Phone);
    const field = readDialog().querySelector('input[type="tel"]') as HTMLInputElement;
    field.value = '+380501234567';
    field.dispatchEvent(new Event('input'));
    await waitUntilSettled();

    (findFooter(ROOM_BOOKING_TEXT.book) as HTMLButtonElement).click();
    await waitUntilSettled();
    findFooter(ROOM_BOOKING_TEXT.back)?.click();

    expect(fixture.componentInstance.events).toEqual(['phone +380501234567', 'back']);
  });

  it('F-22 AC-4: a 422 of the API at the phone shows the app’s words under the field, marks it invalid and keeps the action off until the phone changes', async () => {
    await show(BookingStep.Phone);
    const field = readDialog().querySelector('input[type="tel"]') as HTMLInputElement;
    field.value = '+380501234567';
    field.dispatchEvent(new Event('input'));
    await waitUntilSettled();
    (findFooter(ROOM_BOOKING_TEXT.book) as HTMLButtonElement).click();
    fixture.componentInstance.refusals.set({
      phone: {
        sentValue: '+380501234567',
        error: buildAccountError(AccountErrorKind.PhoneFormat),
      },
    });
    await waitUntilSettled();

    expect(readDialog().textContent).toContain(ACCOUNT_ERROR_TEXT[AccountErrorKind.PhoneFormat]);
    expect(field.getAttribute('aria-invalid')).toBe('true');
    expect((findFooter(ROOM_BOOKING_TEXT.book) as HTMLButtonElement).disabled).toBe(true);

    field.value = '+380671234567';
    field.dispatchEvent(new Event('input'));
    await waitUntilSettled();
    expect(readDialog().textContent).not.toContain(
      ACCOUNT_ERROR_TEXT[AccountErrorKind.PhoneFormat]
    );
    expect((findFooter(ROOM_BOOKING_TEXT.book) as HTMLButtonElement).disabled).toBe(false);
  });

  it('F-22 AC-4: a refused search says why in the words it is given and offers only «Закрити», so the same request is not sent again @BKG-INV-002', async () => {
    fixture.componentInstance.failure.set(ROOM_BOOKING_TEXT.guestsFailedHint);
    await show(BookingStep.Refused);

    expect(readDialog().textContent).toContain(ROOM_BOOKING_TEXT.guestsFailedHint);
    expect(readFooterNames()).toEqual([ROOM_BOOKING_TEXT.close]);
  });

  it('F-22 AC-4: a room taken names the room and offers «Знайти»; a failed request offers «Повторити» @BKG-INV-001', async () => {
    await show(BookingStep.Taken);
    expect(readDialog().textContent).toContain(`«${ROOM!.name}»`);
    expect(readFooterNames()).toEqual([ROOM_BOOKING_TEXT.close, ROOM_BOOKING_TEXT.search]);

    await show(BookingStep.Failed);
    findFooter(ROOM_BOOKING_TEXT.retry)?.click();
    expect(fixture.componentInstance.events).toEqual(['retry']);
  });

  it('F-22 AC-3: a made booking says it waits for the hotel, shows the stay and leads to the bookings @BKG-LC-001', async () => {
    await show(BookingStep.Booked);
    expect(readDialog().textContent).toContain(ROOM_BOOKING_TEXT.bookedAlert);
    expect(readDialog().querySelector('ht-stay-summary dl')).not.toBeNull();
    expect(findFooter(ROOM_BOOKING_TEXT.bookings)?.getAttribute('href')).toBe('/profile');
  });
});
