import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { LOCALE_ID } from '@angular/core';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient, type HttpRequest } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter, Router } from '@angular/router';
import { By } from '@angular/platform-browser';
import { MessageService } from 'primeng/api';
import { BookingStatus, DeskAction } from '@shared/api/generated/api-models';
import { CHANGE_FLOW } from '@shared/models/change-flow.constants';
import { StayErrorKind } from '@shared/models/stay-error-kind.enum';
import { STAY_ERROR_TEXT } from '@shared/models/stay-error.constants';
import { buildRoomOffer, buildRoomPage } from '@shared/testing/build-room-offer';
import { DateRangeField } from '@shared/ui/date-range-field/date-range-field';
import { toIsoDate } from '@shared/utils/to-iso-date.util';
import { BookingChangePage } from './feature/booking-change/booking-change-page';
import { buildDeskBooking } from './feature/reception/testing/build-desk-booking';
import { DeskChangeService } from './feature/reception/services/desk-change-service/desk-change-service';

const MS_PER_DAY = 86_400_000;
const findDay = (days: number): string => toIsoDate(new Date(Date.now() + days * MS_PER_DAY));
const buildBooking = (actions = [DeskAction.Change, DeskAction.Cancel]) =>
  buildDeskBooking({
    status: BookingStatus.Confirmed,
    checkIn: findDay(10),
    checkOut: findDay(13),
    actions,
  });
const isRooms = (request: HttpRequest<unknown>) =>
  request.url === '/desk/bookings/b-1/available-rooms';
const isBooking = (request: HttpRequest<unknown>) =>
  request.url === '/desk/bookings/b-1' && request.method === 'GET';
const isChange = (request: HttpRequest<unknown>) =>
  request.url === '/desk/bookings/b-1' && request.method === 'PUT';

/** The change form of the front desk (UC-17): the customer's page with the desk's flow, the hotel fixed. */
describe('Front desk change form', () => {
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
  const answerRooms = () =>
    http
      .expectOne(isRooms)
      .flush(
        buildRoomPage([
          buildRoomOffer(),
          buildRoomOffer({ id: 'r-2', name: 'Комфорт із балконом' }),
        ])
      );
  const open = async (booking = buildBooking()) => {
    fixture.componentRef.setInput('bookingId', 'b-1');
    await flushView();
    http.expectOne(isBooking).flush(booking);
    await flushView();
    if (booking.actions.includes(DeskAction.Change)) {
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
  const sendRefusedChange = async (rule: string) => {
    findPrimary()?.click();
    await flushView();
    findDialogButton('Змінити')?.click();
    http
      .expectOne(isChange)
      .flush({ status: 409, rule, detail: 'x' }, { status: 409, statusText: 'Conflict' });
    await flushView();
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [BookingChangePage],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        MessageService,
        { provide: CHANGE_FLOW, useExisting: DeskChangeService },
        { provide: LOCALE_ID, useValue: PRODUCT_CONFIG.identity.locale },
      ],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(BookingChangePage);
    element = fixture.nativeElement;
  });

  afterEach(() => http.verify());

  it('F-31 AC-2: opens filled with the booking’s values and its hotel fixed, with no «Змінити» on the hotel and no city asked @BKG-DESK-001', async () => {
    await open();
    const names = [...element.querySelectorAll('h3')].map(heading => heading.textContent.trim());
    expect(names).toEqual(['Готель', 'Гості та дати', 'Номер']);
    const text = element.textContent.replace(/\s+/g, ' ');
    expect(text).toContain('Forest Lodge');
    expect(text).toContain('Закріплено');
    expect(text).toContain('2 гості');
    expect(text).toContain('Стандарт 101');
    expect(text).toContain('Олена Іваненко');
    const buttons = [...element.querySelectorAll('button')].map(button =>
      button.getAttribute('aria-label')
    );
    expect(buttons).toEqual(expect.arrayContaining(['Змінити гостей і дати', 'Змінити номер']));
    expect(buttons).not.toContain('Змінити готель');
    http.expectNone(request => request.url === '/destinations');
  });

  it('F-31 AC-2: asks first with the new price, and sends nothing when the question is closed', async () => {
    await open();
    expect(element.querySelector('aside')?.textContent.replace(/\s+/g, ' ')).toContain('9 600');
    findPrimary()?.click();
    await flushView();
    expect(document.body.textContent).toContain('Змінити бронювання?');
    expect(document.body.textContent).toContain('стан бронювання не зміниться');
    findDialogButton('Скасувати')?.click();
    await flushView();
    http.expectNone(isChange);
  });

  it('F-31 AC-2: confirmed, it sends the values of the form to the desk’s change and goes back to the list @BKG-LC-001 @BKG-DESK-001', async () => {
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
    const put = http.expectOne(isChange);
    expect(put.request.body).toEqual({
      roomId: 'r-1',
      checkIn: findDay(10),
      checkOut: findDay(13),
      guests: 2,
    });
    put.flush(buildBooking());
    await flushView();
    expect(target).toBe('/reception');
  });

  it('F-31 AC-3: a stay outside the booking window shows the reason, disables «Змінити» and sends nothing @BKG-INV-003', async () => {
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
    http.expectNone(isRooms);
    http.expectNone(isChange);
  });

  it('F-31 AC-3: a taken room says so and offers the rooms again @BKG-INV-001', async () => {
    await open();
    await sendRefusedChange('BKG-INV-001');
    answerRooms();
    await flushView();
    expect(element.querySelector('[role="alert"]')?.textContent).toContain('щойно зайняли');
    expect(element.querySelectorAll('article').length).toBe(2);
  });

  it('F-31 AC-3: a 409 of the change window says the booking can no longer be changed and reads it again @BKG-LC-002', async () => {
    await open();
    await sendRefusedChange('BKG-LC-002');
    http.expectOne(isBooking).flush(buildBooking([DeskAction.Cancel]));
    await flushView();
    expect(element.textContent).toContain('Бронювання вже не можна змінити');
    expect(element.querySelector('aside')).toBeNull();
  });

  it('F-31 AC-1: a booking whose actions have no change shows no form @BKG-LC-002', async () => {
    await open(buildBooking([DeskAction.Confirm]));
    expect(element.textContent).toContain('Бронювання вже не можна змінити');
    expect(element.querySelector('aside')).toBeNull();
  });

  it('F-31 AC-1: another hotel’s booking is not found @BKG-DESK-001', async () => {
    fixture.componentRef.setInput('bookingId', 'b-1');
    await flushView();
    http.expectOne(isBooking).flush({ status: 404 }, { status: 404, statusText: 'Not Found' });
    await flushView();
    expect(element.textContent).toContain('Бронювання не знайдено');
  });
});
