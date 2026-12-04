import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { LOCALE_ID } from '@angular/core';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient, type HttpRequest } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter, Router } from '@angular/router';
import { MessageService } from 'primeng/api';
import { By } from '@angular/platform-browser';
import { DestinationKind } from '@shared/api/generated/api-models';
import { DateRangeField } from '@shared/ui/date-range-field/date-range-field';
import { SelectField } from '@shared/ui/select-field/select-field';

import { STAY_ERROR_TEXT } from '@shared/models/stay-error.constants';
import { StayErrorKind } from '@shared/models/stay-error-kind.enum';
import { buildBooking } from '@shared/testing/build-booking';
import { buildRoomOffer, buildRoomPage } from '@shared/testing/build-room-offer';
import { toIsoDate } from '@shared/utils/to-iso-date.util';
import { CHANGE_FLOW } from '@shared/models/change-flow.constants';
import { BookingChangePage } from './booking-change-page';
import { CustomerChangeService } from './services/customer-change-service/customer-change-service';

const MS_PER_DAY = 86_400_000;
const findDay = (days: number): string => toIsoDate(new Date(Date.now() + days * MS_PER_DAY));
const BOOKING = () => buildBooking({ checkIn: findDay(10), checkOut: findDay(13) });
const isRooms = (request: HttpRequest<unknown>) => request.url === '/bookings/b-1/available-rooms';
const isHotels = (request: HttpRequest<unknown>) =>
  request.url === '/bookings/b-1/available-hotels';
const isBooking = (request: HttpRequest<unknown>) => request.url === '/bookings/b-1';

describe('BookingChangePage', () => {
  let fixture: ComponentFixture<BookingChangePage>;
  let http: HttpTestingController;
  let element: HTMLElement;

  const flushView = async () => {
    for (let round = 0; round < 3; round++) {
      TestBed.tick();
      fixture.detectChanges();
      await new Promise(resolve => setTimeout(resolve));
    }
  };
  const answerReads = (booking = BOOKING()) => {
    http
      .match(request => request.url === '/destinations')
      .forEach(request =>
        request.flush({
          items: [{ kind: DestinationKind.City, name: 'Львів', city: 'Львів' }],
          total: 1,
          page: 0,
          size: 100,
        })
      );
    http.expectOne(request => isBooking(request) && request.method === 'GET').flush(booking);
  };
  const answerRooms = () => {
    http
      .expectOne(isRooms)
      .flush(
        buildRoomPage([
          buildRoomOffer(),
          buildRoomOffer({ id: 'r-2', name: 'Комфорт із балконом' }),
        ])
      );
  };
  const open = async (booking = BOOKING()) => {
    fixture.componentRef.setInput('bookingId', 'b-1');
    await flushView();
    answerReads(booking);
    await flushView();
    if (booking.canChange) {
      answerRooms();
      await flushView();
    }
  };
  const findButton = (name: string) =>
    [...element.querySelectorAll('button')].find(
      button => button.getAttribute('aria-label') === name
    ) as HTMLButtonElement;
  const findPrimary = () => element.querySelector<HTMLButtonElement>('aside button');
  const findDialogButton = (name: string) =>
    [...document.querySelectorAll('button')]
      .filter(button => button.textContent.trim() === name)
      .pop();
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [BookingChangePage],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        MessageService,
        { provide: CHANGE_FLOW, useExisting: CustomerChangeService },
        { provide: LOCALE_ID, useValue: PRODUCT_CONFIG.identity.locale },
      ],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(BookingChangePage);
    element = fixture.nativeElement;
  });

  afterEach(() => http.verify());

  it('F-26 AC-2: opens filled with the booking’s values: every step done, named «Змінити» for each, and no choice asked @BKG-INV-002 @BKG-INV-003 @BKG-INV-004', async () => {
    await open();
    expect(element.querySelector('h1')?.textContent.trim()).toBe('Зміна бронювання');
    const names = [...element.querySelectorAll('h3')].map(heading => heading.textContent.trim());
    expect(names).toEqual(['Місто', 'Гості та дати', 'Готель', 'Номер']);
    const text = element.textContent.replace(/\s+/g, ' ');
    expect(text).toContain('Яремче');
    expect(text).toContain('2 гості');
    expect(text).toContain('Forest Lodge');
    expect(text).toContain('Двомісний з балконом');
    expect(
      [...element.querySelectorAll('button')].map(button => button.getAttribute('aria-label'))
    ).toEqual(
      expect.arrayContaining([
        'Змінити місто',
        'Змінити гостей і дати',
        'Змінити готель',
        'Змінити номер',
      ])
    );
  });

  it('F-26 AC-2: a changed earlier step clears the later ones, which wait in turn, and nothing is asked for them @BKG-LC-002', async () => {
    await open();
    findButton('Змінити місто').click();
    await flushView();
    const cities = fixture.debugElement.query(By.directive(SelectField));
    cities.componentInstance.value.set('Львів');
    await flushView();
    expect(element.querySelectorAll('section[aria-disabled="true"]').length).toBe(2);
    expect(element.textContent).toContain('Відкриється, коли ви оберете гостей і дати');
    expect(
      element.querySelector<HTMLButtonElement>('button[type="button"]:disabled')
    ).not.toBeNull();
    http.expectNone(isHotels);
  });

  it('F-26 AC-4: a stay outside the booking window shows the reason, disables «Змінити» and sends nothing @BKG-INV-003', async () => {
    await open();
    findButton('Змінити гостей і дати').click();
    await flushView();
    const dates = fixture.debugElement.query(By.directive(DateRangeField)).componentInstance;
    const beyond = PRODUCT_CONFIG.domain.stay.windowDays + 5;
    dates.value.set({ checkIn: findDay(beyond), checkOut: findDay(beyond + 2) });
    dates.touch.emit();
    await flushView();
    expect(element.textContent).toContain(STAY_ERROR_TEXT[StayErrorKind.Limits]);
    expect(findPrimary()?.disabled).toBe(true);
    http.expectNone(isHotels);
    http.expectNone(request => request.method === 'PUT');
  });

  it('F-26 AC-3: shows the new price, asks first, and sends nothing when the question is closed', async () => {
    await open();
    expect(element.querySelector('aside')?.textContent.replace(/\s+/g, ' ')).toContain('9 600');
    findPrimary()?.click();
    await flushView();
    expect(document.body.textContent).toContain('Змінити бронювання?');
    findDialogButton('Скасувати')?.click();
    await flushView();
    http.expectNone(request => request.method === 'PUT');
  });

  it('F-26 AC-3: confirmed, it sends the booking’s values and goes back to the bookings with a toast @BKG-LC-001', async () => {
    await open();
    const router = TestBed.inject(Router);
    let target = '';
    router.navigate = ((commands: unknown[]) => {
      target = commands.join('');
      return Promise.resolve(true);
    }) as typeof router.navigate;
    findPrimary()?.click();
    await flushView();
    findDialogButton('Змінити')?.click();
    const put = http.expectOne(request => request.method === 'PUT');
    expect(put.request.body).toEqual({
      roomId: 'r-1',
      checkIn: findDay(10),
      checkOut: findDay(13),
      guests: 2,
    });
    put.flush(BOOKING());
    await flushView();
    expect(target).toBe('/profile');
  });

  it('F-26 AC-4: a taken room says so and offers the rooms again @BKG-INV-001', async () => {
    await open();
    findPrimary()?.click();
    await flushView();
    findDialogButton('Змінити')?.click();
    http
      .expectOne(request => request.method === 'PUT')
      .flush(
        { status: 409, rule: 'BKG-INV-001', detail: 'taken' },
        { status: 409, statusText: 'Conflict' }
      );
    await flushView();
    answerRooms();
    await flushView();
    expect(element.querySelector('[role="alert"]')?.textContent).toContain('щойно зайняли');
    expect(element.querySelectorAll('article').length).toBe(2);
  });

  it('F-26 AC-4: a 409 of the change window says the booking can no longer be changed and reads it again @BKG-LC-002', async () => {
    await open();
    findPrimary()?.click();
    await flushView();
    findDialogButton('Змінити')?.click();
    http
      .expectOne(request => request.method === 'PUT')
      .flush(
        { status: 409, rule: 'BKG-LC-002', detail: 'window' },
        { status: 409, statusText: 'Conflict' }
      );
    await flushView();
    http
      .expectOne(request => isBooking(request) && request.method === 'GET')
      .flush(buildBooking({ canChange: false }));
    await flushView();
    expect(element.textContent).toContain('Бронювання вже не можна змінити');
    expect(element.querySelector('aside')).toBeNull();
  });

  it('F-26 AC-1: a booking the API says cannot be changed shows no form @BKG-LC-002', async () => {
    await open(buildBooking({ canChange: false }));
    expect(element.textContent).toContain('Бронювання вже не можна змінити');
    expect(element.querySelector('aside')).toBeNull();
  });

  it('F-26 AC-1: another customer’s booking is not found @BKG-AUTH-001', async () => {
    fixture.componentRef.setInput('bookingId', 'b-1');
    await flushView();
    http
      .match(request => request.url === '/destinations')
      .forEach(request => request.flush({ items: [], total: 0, page: 0, size: 100 }));
    http.expectOne(isBooking).flush({ status: 404 }, { status: 404, statusText: 'Not Found' });
    await flushView();
    expect(element.textContent).toContain('Бронювання не знайдено');
  });
});
