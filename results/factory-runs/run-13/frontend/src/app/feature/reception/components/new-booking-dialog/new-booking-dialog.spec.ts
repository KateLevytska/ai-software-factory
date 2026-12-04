import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { LOCALE_ID, type Type } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { ListView } from '@shared/models/list-view.enum';
import { buildRoomOffer, buildRoomPage } from '@shared/testing/build-room-offer';
import { setFakeBrowserApis } from '@shared/testing/set-fake-browser-apis';
import { DateRangeField } from '@shared/ui/date-range-field/date-range-field';
import { SelectField } from '@shared/ui/select-field/select-field';
import { toIsoDate } from '@shared/utils/to-iso-date.util';
import { toRoomOffers } from '@shared/utils/to-room-offers.util';
import { NEW_BOOKING_TEXT } from '../../models/new-booking.constants';
import type { NewBookingRoomParams, NewBookingSubmit } from '../../models/new-booking.model';
import { NewBookingDialog } from './new-booking-dialog';

const MS_PER_DAY = 86_400_000;
const STAY = {
  checkIn: toIsoDate(new Date(Date.now() + 5 * MS_PER_DAY)),
  checkOut: toIsoDate(new Date(Date.now() + 7 * MS_PER_DAY)),
};
const HOTELS = [{ value: 'h-1', label: 'Forest Lodge', timeZone: 'Europe/Kyiv' }];
const OFFERS = toRoomOffers(
  buildRoomPage([buildRoomOffer({ id: 'r-1', name: 'Стандарт 101' })]),
  PRODUCT_CONFIG.identity.locale
).items;

describe('NewBookingDialog', () => {
  let fixture: ComponentFixture<NewBookingDialog>;
  const searches: (NewBookingRoomParams | undefined)[] = [];
  const submits: NewBookingSubmit[] = [];

  const waitUntilSettled = async (): Promise<void> => {
    TestBed.tick();
    await fixture.whenStable();
  };
  const readDialog = (): HTMLElement =>
    document.body.querySelector<HTMLElement>('[role="dialog"]')!;
  const instanceOf = <T>(type: Type<T>, index = 0): T =>
    fixture.debugElement.queryAll(By.directive(type))[index]!.componentInstance;
  const type = async (label: string, text: string): Promise<void> => {
    const field = readDialog().querySelector<HTMLInputElement>(`input[aria-label="${label}"]`)!;
    field.value = text;
    field.dispatchEvent(new Event('input'));
    field.dispatchEvent(new Event('blur'));
    await waitUntilSettled();
  };
  const findCreate = (): HTMLButtonElement =>
    [...readDialog().querySelectorAll('button')].find(
      button => button.textContent?.trim() === NEW_BOOKING_TEXT.create
    )!;

  beforeEach(async () => {
    setFakeBrowserApis();
    searches.length = 0;
    submits.length = 0;
    await TestBed.configureTestingModule({
      providers: [{ provide: LOCALE_ID, useValue: PRODUCT_CONFIG.identity.locale }],
    }).compileComponents();
    fixture = TestBed.createComponent(NewBookingDialog);
    fixture.componentRef.setInput('hotels', HOTELS);
    fixture.componentRef.setInput('offers', []);
    fixture.componentInstance.searched.subscribe(params => searches.push(params));
    fixture.componentInstance.submitted.subscribe(submit => submits.push(submit));
    await waitUntilSettled();
  });

  afterEach(() => {
    readDialog()?.parentElement?.remove();
  });

  it('F-32 AC-1: «Створити» stays off until every field is valid and a room is chosen @BKG-DESK-001', async () => {
    expect(findCreate().disabled).toBe(true);
    await type("Ім'я", 'Марія');
    await type('Прізвище', 'Шевченко');
    await type(NEW_BOOKING_TEXT.phone, '+380501112233');
    expect(findCreate().disabled).toBe(true);

    instanceOf(DateRangeField).value.set(STAY);
    fixture.componentRef.setInput('offers', OFFERS);
    fixture.componentRef.setInput('roomsView', ListView.Loaded);
    await waitUntilSettled();
    instanceOf(SelectField).value.set('r-1');
    await waitUntilSettled();
    expect(findCreate().disabled).toBe(false);

    findCreate().click();
    await waitUntilSettled();
    expect(submits).toHaveLength(1);
    expect(submits[0]?.roomName).toBe('Стандарт 101');
  });

  it('F-32 AC-3: asks the rooms of the hotel once the dates are valid, and not again for another field @BKG-INV-003', async () => {
    instanceOf(DateRangeField).value.set(STAY);
    await waitUntilSettled();
    expect(searches.at(-1)).toEqual({
      hotelId: 'h-1',
      stay: STAY,
      guests: PRODUCT_CONFIG.domain.stay.guestsMin,
    });
    const asked = searches.length;
    await type("Ім'я", 'Марія');
    expect(searches).toHaveLength(asked);
  });

  it('F-32 AC-3: a room no longer offered is no longer chosen @BKG-INV-001', async () => {
    fixture.componentRef.setInput('offers', OFFERS);
    await waitUntilSettled();
    instanceOf(SelectField).value.set('r-1');
    await waitUntilSettled();
    fixture.componentRef.setInput('offers', []);
    await waitUntilSettled();
    expect(instanceOf(SelectField).value()).toBeNull();
  });

  it('F-32 AC-4: the hotel is asked only when the receptionist serves several', async () => {
    expect(readDialog().querySelectorAll('ht-select-field')).toHaveLength(1);
    fixture.componentRef.setInput('serveSeveral', true);
    await waitUntilSettled();
    expect(readDialog().querySelectorAll('ht-select-field')).toHaveLength(2);
  });

  it('F-32 AC-3: closing the dialog emits closed and sends nothing', async () => {
    let closed = 0;
    fixture.componentInstance.closed.subscribe(() => closed++);
    [...readDialog().querySelectorAll('button')]
      .find(button => button.textContent?.trim() === NEW_BOOKING_TEXT.cancel)!
      .click();
    await waitUntilSettled();
    expect(closed).toBe(1);
    expect(submits).toHaveLength(0);
  });
});
