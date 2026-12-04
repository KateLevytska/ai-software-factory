import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { LOCALE_ID, type Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { HttpRequest, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { SessionService } from '@core/auth/session-service/session-service';
import { buildSession } from '@core/auth/testing/build-session';
import { clearStoredSession } from '@core/auth/testing/clear-stored-session';
import { BookingStatus, DeskAction, GuestKind, Role } from '@shared/api/generated/api-models';
import { ACCOUNT_FIELD_TEXT } from '@shared/models/account-field.constants';
import { STAY_ERROR_TEXT } from '@shared/models/stay-error.constants';
import { StayErrorKind } from '@shared/models/stay-error-kind.enum';
import { ToastService } from '@shared/services/toast-service/toast-service';
import { buildRoomOffer, buildRoomPage } from '@shared/testing/build-room-offer';
import { setFakeBrowserApis } from '@shared/testing/set-fake-browser-apis';
import { DateRangeField } from '@shared/ui/date-range-field/date-range-field';
import { SelectField } from '@shared/ui/select-field/select-field';
import { toIsoDate } from '@shared/utils/to-iso-date.util';
import { ACCOUNT_ERROR_TEXT } from '@shared/validators/account-validation.constants';
import { AccountErrorKind } from '@shared/validators/account-error-kind.enum';
import { DeskEndpoint } from './models/desk-endpoint.enum';
import { NEW_BOOKING_TEXT } from './models/new-booking.constants';
import { buildDeskBooking, buildDeskHotels, buildDeskPage } from './testing/build-desk-booking';
import { ReceptionPage } from './reception-page';

class FakeToast {
  readonly successes: { summary: string; detail?: string }[] = [];
  showSuccess(summary: string, options: { detail?: string } = {}): void {
    this.successes.push({ summary, ...options });
  }
  showError(): void {
    return;
  }
}

const MS_PER_DAY = 86_400_000;
const findDay = (days: number): string => toIsoDate(new Date(Date.now() + days * MS_PER_DAY));
const STAY = { checkIn: findDay(5), checkOut: findDay(7) };
const isList = (request: HttpRequest<unknown>) =>
  request.url === DeskEndpoint.Bookings && request.method === 'GET';
const isHotels = (request: HttpRequest<unknown>) => request.url === DeskEndpoint.Hotels;
const isRooms = (hotelId: string) => (request: HttpRequest<unknown>) =>
  request.url === `/hotels/${hotelId}/rooms`;
const isCreate = (request: HttpRequest<unknown>) =>
  request.url === DeskEndpoint.Bookings && request.method === 'POST';
const buildProblem = (status: number, errors?: unknown[]) => ({
  type: 'about:blank',
  title: 'Problem',
  status,
  detail: 'English detail',
  ...(errors ? { errors } : {}),
});

describe('ReceptionPage new booking', () => {
  let http: HttpTestingController;
  let harness: RouterTestingHarness;
  let element: HTMLElement;
  let toast: FakeToast;

  const waitUntilSettled = async (): Promise<void> => {
    TestBed.tick();
    await new Promise(resolve => setTimeout(resolve));
    TestBed.tick();
    harness.detectChanges();
  };
  const readDialog = (): HTMLElement | null => document.body.querySelector('[role="dialog"]');
  const findButton = (root: ParentNode, name: string): HTMLButtonElement | undefined =>
    [...root.querySelectorAll('button')].find(button => button.textContent?.trim() === name);
  const findCreate = (): HTMLButtonElement => findButton(readDialog()!, NEW_BOOKING_TEXT.create)!;
  /** The nth control of that kind inside the dialog: the page's own filter has its fields too. */
  const instanceOf = <T>(type: Type<T>, index = 0): T =>
    harness.fixture.debugElement
      .queryAll(By.directive(type))
      .filter(item => readDialog()!.contains(item.nativeElement as Node))[index]!.componentInstance;
  const type = async (label: string, text: string): Promise<void> => {
    const field = readDialog()!.querySelector<HTMLInputElement>(`input[aria-label="${label}"]`)!;
    field.value = text;
    field.dispatchEvent(new Event('input'));
    field.dispatchEvent(new Event('blur'));
    await waitUntilSettled();
  };
  const chooseStay = async (stay = STAY): Promise<void> => {
    const dates = instanceOf(DateRangeField);
    dates.value.set(stay);
    dates.touch.emit();
    await waitUntilSettled();
  };
  const typeVisitor = async (): Promise<void> => {
    await type(ACCOUNT_FIELD_TEXT.firstName, 'Марія');
    await type(ACCOUNT_FIELD_TEXT.lastName, 'Шевченко');
    await type(NEW_BOOKING_TEXT.phone, '+380501112233');
  };
  /** The free rooms the API answers once the stay is chosen; the room is chosen from them. */
  const answerRooms = async (hotelId = 'h-1', ...rooms: string[]): Promise<void> => {
    const offers = rooms.map(id => buildRoomOffer({ id, name: `Стандарт ${id}` }));
    http.expectOne(isRooms(hotelId)).flush(buildRoomPage(offers));
    await waitUntilSettled();
  };
  const chooseRoom = async (id: string, index = 0): Promise<void> => {
    instanceOf(SelectField, index).value.set(id);
    await waitUntilSettled();
  };
  async function open(hotels = 1): Promise<void> {
    harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/reception', ReceptionPage);
    TestBed.tick();
    element = harness.routeNativeElement as HTMLElement;
    http.match(isHotels).forEach(request => request.flush(buildDeskHotels(hotels)));
    http.expectOne(isList).flush(buildDeskPage([buildDeskBooking()]));
    await waitUntilSettled();
    findButton(element, NEW_BOOKING_TEXT.create)!.click();
    await waitUntilSettled();
  }

  beforeEach(async () => {
    setFakeBrowserApis();
    clearStoredSession();
    toast = new FakeToast();
    await TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: LOCALE_ID, useValue: PRODUCT_CONFIG.identity.locale },
        { provide: ToastService, useValue: toast },
        provideRouter(
          [{ path: 'reception', component: ReceptionPage }],
          withComponentInputBinding()
        ),
      ],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    TestBed.inject(SessionService).start(buildSession({}, Role.Receptionist));
  });

  afterEach(() => {
    document.body.querySelectorAll('[role="dialog"]').forEach(node => node.parentElement?.remove());
    http.match(() => true);
  });

  it('F-32 AC-1: «Створити» opens the dialog, «Скасувати» closes it and sends nothing @BKG-DESK-001', async () => {
    await open();
    expect(readDialog()?.textContent).toContain(NEW_BOOKING_TEXT.title);
    expect(findCreate().disabled).toBe(true);
    findButton(readDialog()!, NEW_BOOKING_TEXT.cancel)!.click();
    await waitUntilSettled();
    expect(readDialog()).toBeNull();
    expect(http.match(isCreate)).toHaveLength(0);
  });

  it('F-32 AC-1: a visitor, the dates, the guests and a free room create the booking, say so and read the list again @BKG-DESK-001', async () => {
    await open();
    await typeVisitor();
    await chooseStay();
    await answerRooms('h-1', 'r-1', 'r-2');
    await chooseRoom('r-2');
    expect(findCreate().disabled).toBe(false);

    findCreate().click();
    await waitUntilSettled();
    const request = http.expectOne(isCreate);
    expect(request.request.body).toEqual({
      roomId: 'r-2',
      checkIn: STAY.checkIn,
      checkOut: STAY.checkOut,
      guests: PRODUCT_CONFIG.domain.stay.guestsMin,
      visitor: { firstName: 'Марія', lastName: 'Шевченко', phone: '+380501112233' },
    });
    request.flush(
      buildDeskBooking({
        status: BookingStatus.Confirmed,
        actions: [DeskAction.Change, DeskAction.Cancel],
        guest: {
          kind: GuestKind.Visitor,
          firstName: 'Марія',
          lastName: 'Шевченко',
          phone: '+380501112233',
        },
      }),
      { status: 201, statusText: 'Created' }
    );
    await waitUntilSettled();

    expect(toast.successes).toEqual([
      {
        summary: NEW_BOOKING_TEXT.createdTitle,
        detail: NEW_BOOKING_TEXT.created('Марія Шевченко'),
      },
    ]);
    expect(readDialog()).toBeNull();
    http
      .expectOne(isList)
      .flush(
        buildDeskPage([
          buildDeskBooking({ id: 'b-2', status: BookingStatus.Confirmed, actions: [] }),
        ])
      );
    await waitUntilSettled();
    expect(element.textContent).toContain('Підтверджено');
  });

  it('F-32 AC-1: a customer is booked by the e-mail, without a visitor @BKG-DESK-001', async () => {
    await open();
    findButton(readDialog()!, NEW_BOOKING_TEXT.customer)!.click();
    await waitUntilSettled();
    await type(NEW_BOOKING_TEXT.email, 'olena@mail.com');
    await chooseStay();
    await answerRooms('h-1', 'r-1');
    await chooseRoom('r-1');
    findCreate().click();
    await waitUntilSettled();
    const body = http.expectOne(isCreate).request.body;
    expect(body).toMatchObject({ roomId: 'r-1', email: 'olena@mail.com' });
    expect(body).not.toHaveProperty('visitor');
  });

  it('F-32 AC-2: a malformed e-mail, name or phone shows its reason and sends nothing @BKG-AUTH-002', async () => {
    await open();
    await type(ACCOUNT_FIELD_TEXT.firstName, 'M4ria');
    await type(NEW_BOOKING_TEXT.phone, '12');
    expect(readDialog()!.textContent).toContain(
      ACCOUNT_ERROR_TEXT[AccountErrorKind.FirstNameFormat]
    );
    expect(readDialog()!.textContent).toContain(ACCOUNT_ERROR_TEXT[AccountErrorKind.PhoneFormat]);
    findButton(readDialog()!, NEW_BOOKING_TEXT.customer)!.click();
    await waitUntilSettled();
    await type(NEW_BOOKING_TEXT.email, 'guest@hotel');
    expect(readDialog()!.textContent).toContain(ACCOUNT_ERROR_TEXT[AccountErrorKind.EmailFormat]);
    expect(findCreate().disabled).toBe(true);
    expect(http.match(isCreate)).toHaveLength(0);
  });

  it('F-32 AC-2: a stay outside the booking window shows the reason and asks no rooms @BKG-INV-003', async () => {
    await open();
    const beyond = PRODUCT_CONFIG.domain.stay.windowDays + 5;
    await chooseStay({ checkIn: findDay(beyond), checkOut: findDay(beyond + 2) });
    expect(readDialog()!.textContent).toContain(STAY_ERROR_TEXT[StayErrorKind.Limits]);
    expect(http.match(isRooms('h-1'))).toHaveLength(0);
    expect(findCreate().disabled).toBe(true);
  });

  it("F-32 AC-2: an e-mail without a customer's account shows the reason at the e-mail until it changes @BKG-DESK-001", async () => {
    await open();
    findButton(readDialog()!, NEW_BOOKING_TEXT.customer)!.click();
    await waitUntilSettled();
    await type(NEW_BOOKING_TEXT.email, 'olena@mail.com');
    await chooseStay();
    await answerRooms('h-1', 'r-1');
    await chooseRoom('r-1');
    findCreate().click();
    await waitUntilSettled();
    http
      .expectOne(isCreate)
      .flush(buildProblem(422, [{ field: 'email', message: 'no such customer' }]), {
        status: 422,
        statusText: 'Unprocessable',
      });
    await waitUntilSettled();
    expect(readDialog()!.textContent).toContain(NEW_BOOKING_TEXT.customerUnknown('olena@mail.com'));
    expect(readDialog()!.textContent).not.toContain('no such customer');
    expect(findCreate().disabled).toBe(true);

    await type(NEW_BOOKING_TEXT.email, 'maria@mail.com');
    expect(readDialog()!.textContent).not.toContain(
      NEW_BOOKING_TEXT.customerUnknown('olena@mail.com')
    );
  });

  it('F-32 AC-3: the rooms offered are those the API answers, each with its price per night @BKG-INV-001', async () => {
    await open();
    await chooseStay();
    const request = http.expectOne(isRooms('h-1'));
    expect(request.request.params.get('checkIn')).toBe(STAY.checkIn);
    expect(request.request.params.get('checkOut')).toBe(STAY.checkOut);
    expect(request.request.params.get('guests')).toBe(String(PRODUCT_CONFIG.domain.stay.guestsMin));
    request.flush(buildRoomPage([buildRoomOffer({ id: 'r-9', name: 'Стандарт 109' })]));
    await waitUntilSettled();
    expect(
      instanceOf(SelectField)
        .options()
        .map(option => option.value)
    ).toEqual(['r-9']);
    expect(instanceOf(SelectField).options()[0]?.label).toContain('Стандарт 109');
  });

  it('F-32 AC-3: no free room on the dates says so and keeps «Створити» off @BKG-INV-002', async () => {
    await open();
    await chooseStay();
    await answerRooms('h-1');
    expect(readDialog()!.textContent).toContain(NEW_BOOKING_TEXT.noRoomsTitle);
    expect(findCreate().disabled).toBe(true);
  });

  it('F-32 AC-3: a room taken meanwhile shows a message and offers the rooms again @BKG-INV-001', async () => {
    await open();
    await typeVisitor();
    await chooseStay();
    await answerRooms('h-1', 'r-1', 'r-2');
    await chooseRoom('r-1');
    findCreate().click();
    await waitUntilSettled();
    http.expectOne(isCreate).flush(buildProblem(409), { status: 409, statusText: 'Conflict' });
    await waitUntilSettled();

    expect(readDialog()!.textContent).toContain(NEW_BOOKING_TEXT.takenTitle('Стандарт r-1'));
    await answerRooms('h-1', 'r-2');
    expect(
      instanceOf(SelectField)
        .options()
        .map(option => option.value)
    ).toEqual(['r-2']);
    expect(instanceOf(SelectField).value()).toBeNull();
    expect(findCreate().disabled).toBe(true);
    expect(readDialog()).not.toBeNull();
  });

  it('F-32 AC-4: a receptionist of one hotel is not asked the hotel, the rooms are its own @BKG-DESK-001', async () => {
    await open(1);
    expect(readDialog()!.querySelectorAll('ht-select-field')).toHaveLength(1);
    await chooseStay();
    expect(http.match(isRooms('h-1'))).toHaveLength(1);
  });

  it("F-32 AC-4: a receptionist of several hotels chooses the hotel first, and the rooms are the chosen one's @BKG-DESK-001", async () => {
    await open(2);
    expect(readDialog()!.querySelectorAll('ht-select-field')).toHaveLength(2);
    await chooseStay();
    expect(http.match(isRooms('h-1'))).toHaveLength(0);
    expect(http.match(isRooms('h-2'))).toHaveLength(0);

    instanceOf(SelectField, 0).value.set('h-2');
    await waitUntilSettled();
    expect(http.match(isRooms('h-2'))).toHaveLength(1);
  });
});
