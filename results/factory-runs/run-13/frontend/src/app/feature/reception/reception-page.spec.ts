import { DESK_TEXT } from '@shared/models/desk.constants';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { LOCALE_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Router, provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { SessionService } from '@core/auth/session-service/session-service';
import { buildSession } from '@core/auth/testing/build-session';
import { clearStoredSession } from '@core/auth/testing/clear-stored-session';
import { NotificationsService } from '@core/notifications/notifications-service/notifications-service';
import { BookingStatus, GuestKind, Role } from '@shared/api/generated/api-models';
import { MessageService } from 'primeng/api';
import { setFakeBrowserApis } from '@shared/testing/set-fake-browser-apis';
import { DeskEndpoint } from './models/desk-endpoint.enum';
import { RECEPTION_TEXT } from './models/reception.constants';
import { buildDeskBooking, buildDeskHotels, buildDeskPage } from './testing/build-desk-booking';
import { ReceptionPage } from './reception-page';

describe('ReceptionPage', () => {
  let http: HttpTestingController;
  let harness: RouterTestingHarness;
  let element: HTMLElement;

  const isList = (request: { url: string }): boolean => request.url === DeskEndpoint.Bookings;
  const isHotels = (request: { url: string }): boolean => request.url === DeskEndpoint.Hotels;

  /** Opens the page at an address and gives the bookings' request, still unanswered; the hotels come as asked. */
  async function open(url: string, hotels = 1) {
    harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(url, ReceptionPage);
    TestBed.tick();
    element = harness.routeNativeElement as HTMLElement;
    http.match(isHotels).forEach(request => request.flush(buildDeskHotels(hotels)));
    return http.match(isList);
  }
  const waitUntilSettled = async (): Promise<void> => {
    TestBed.tick();
    await new Promise(resolve => setTimeout(resolve));
    TestBed.tick();
    harness.detectChanges();
  };
  const findButton = (name: string): HTMLButtonElement | undefined =>
    [...element.querySelectorAll('button')].find(button => button.textContent?.includes(name));

  beforeEach(async () => {
    setFakeBrowserApis();
    clearStoredSession();
    await TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        MessageService,
        { provide: LOCALE_ID, useValue: PRODUCT_CONFIG.identity.locale },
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
    http.match(isList).forEach(request => request.flush(buildDeskPage([])));
    http.match(isHotels).forEach(request => request.flush(buildDeskHotels()));
    http.verify();
  });

  it('F-29 AC-1: greets the receptionist by name and role and lists the bookings in the API order with their number in words @BKG-DESK-001', async () => {
    const [req] = await open('/reception');
    expect(req!.request.params.get('page')).toBe('0');
    expect(req!.request.params.get('size')).toBe(String(PRODUCT_CONFIG.domain.pages.desk));
    expect(req!.request.params.has('from')).toBe(false);
    req!.flush(
      buildDeskPage([buildDeskBooking({ id: 'b-2' }), buildDeskBooking({ id: 'b-1' })], 14)
    );
    await waitUntilSettled();

    expect(element.querySelector('h1')?.textContent?.trim()).toBe(
      'Вітаємо, Олена Коваль (Рецепціоніст)'
    );
    expect(element.querySelectorAll('ht-reception-card')).toHaveLength(2);
    expect(element.querySelector('[role="status"]')?.textContent?.trim()).toBe('14 бронювань');
    expect(element.querySelectorAll('h1')).toHaveLength(1);
    expect(findButton('Створити')).toBeDefined();
  });

  it('F-29 AC-2: a chosen period says its range beside the count and the address asks the API for it @BKG-DESK-001', async () => {
    const [req] = await open(
      '/reception?from=2026-12-10&to=2026-12-13&status=REQUESTED&status=CONFIRMED&guest=Ол&roomId=r-1&page=2'
    );
    const { params } = req!.request;
    expect(params.get('from')).toBe('2026-12-10');
    expect(params.get('to')).toBe('2026-12-13');
    expect(params.getAll('status')).toEqual(['REQUESTED', 'CONFIRMED']);
    expect(params.get('guest')).toBe('Ол');
    expect(params.get('roomId')).toBe('r-1');
    expect(params.get('page')).toBe('1');
    req!.flush(buildDeskPage([buildDeskBooking()], 3));
    await waitUntilSettled();

    expect(element.querySelector('[role="status"]')?.textContent?.trim()).toMatch(
      /^3 бронювання на 10 .+ – 13 .+$/
    );
  });

  it('F-29 AC-2: «Знайти» puts the fields into the address, a new search going to the first page', async () => {
    const [req] = await open('/reception?page=3&guest=Ол');
    req!.flush(buildDeskPage([buildDeskBooking()], 40));
    await waitUntilSettled();

    (element.querySelector('form[role="search"]') as HTMLFormElement).dispatchEvent(
      new Event('submit', { cancelable: true, bubbles: true })
    );
    await waitUntilSettled();

    expect(TestBed.inject(Router).url).toBe('/reception?guest=%D0%9E%D0%BB');
    http.match(isList).forEach(request => request.flush(buildDeskPage([])));
  });

  describe('F-29 AC-2: a guest typed in the filter and «Знайти» pressed', () => {
    /** Types as a person does and presses the real button: the browser's own form check runs too. */
    async function searchFor(guest: string): Promise<void> {
      const [req] = await open('/reception');
      req!.flush(buildDeskPage([buildDeskBooking(), buildDeskBooking({ id: 'b-2' })], 2));
      await waitUntilSettled();
      const input = element.querySelector<HTMLInputElement>('ht-text-field input')!;
      input.value = guest;
      input.dispatchEvent(new Event('input', { bubbles: true }));
      await waitUntilSettled();
      findButton(DESK_TEXT.search)?.click();
      await waitUntilSettled();
    }

    it.each([
      ['a name', 'Олена Коваль'],
      ['a phone', '+380501234567'],
    ])(
      'F-29 AC-2: %s narrows the list by one request and is in the URL @BKG-DESK-001',
      async (_kind, guest) => {
        await searchFor(guest);

        const [asked] = http.match(isList);
        expect(asked.request.params.get('guest')).toBe(guest);
        expect(asked.request.params.get('page')).toBe('0');
        expect(TestBed.inject(Router).url).toBe(`/reception?guest=${encodeURIComponent(guest)}`);
        asked.flush(buildDeskPage([buildDeskBooking()], 1));
        await waitUntilSettled();
        expect(element.querySelector('[role="status"]')?.textContent?.trim()).toBe('1 бронювання');
        expect(element.querySelectorAll('ht-reception-card')).toHaveLength(1);
      }
    );

    it('F-29 AC-2: the guest field is plain text, so the browser accepts a name and a phone', async () => {
      const [req] = await open('/reception');
      req!.flush(buildDeskPage([buildDeskBooking()]));
      await waitUntilSettled();

      const input = element.querySelector<HTMLInputElement>('ht-text-field input')!;
      expect(input.type).toBe('text');
      input.value = '+380501234567';
      expect(input.checkValidity()).toBe(true);
    });
  });

  it('F-29 AC-2: one who serves one hotel has no hotel filter and no hotel on a card @BKG-AUTH-001', async () => {
    const [req] = await open('/reception', 1);
    req!.flush(buildDeskPage([buildDeskBooking()]));
    await waitUntilSettled();

    expect(element.textContent).not.toContain(DESK_TEXT.hotel);
    expect(element.textContent).not.toContain('Forest Lodge');
    expect(element.textContent).toContain(DESK_TEXT.leadOne);
  });

  it('F-29 AC-2: one who serves several hotels has the hotel filter and the hotel on each card @BKG-AUTH-001', async () => {
    const [req] = await open('/reception', 2);
    req!.flush(buildDeskPage([buildDeskBooking()]));
    await waitUntilSettled();

    expect(element.textContent).toContain(DESK_TEXT.hotel);
    expect(element.querySelector('ht-reception-card')?.textContent).toContain('Forest Lodge');
    expect(element.textContent).toContain(DESK_TEXT.leadMany);
  });

  it('F-29 AC-3: a card shows a visitor with the phone and a customer without one as the API says @BKG-DESK-001', async () => {
    const [req] = await open('/reception');
    req!.flush(
      buildDeskPage([
        buildDeskBooking({
          id: 'b-1',
          status: BookingStatus.Confirmed,
          guest: {
            kind: GuestKind.Visitor,
            firstName: 'Марія',
            lastName: 'Шевченко',
            phone: '+380501112233',
          },
        }),
        buildDeskBooking({
          id: 'b-2',
          guest: {
            kind: GuestKind.Customer,
            firstName: 'Андрій',
            lastName: 'Мельник',
            phone: null,
          },
        }),
      ])
    );
    await waitUntilSettled();

    const [visitor, customer] = [...element.querySelectorAll('ht-reception-card')];
    expect(visitor.textContent).toContain('Відвідувач Марія Шевченко');
    expect(visitor.textContent).toContain('+380501112233');
    expect(visitor.textContent).toContain('Підтверджено');
    expect(customer.textContent).toContain('Клієнт Андрій Мельник');
    expect(customer.querySelectorAll('ht-icon[name="phone"]')).toHaveLength(0);
  });

  it("F-29 AC-4: a booking's id shows that booking alone, with «Усі» to the full list and no pager @BKG-DESK-001", async () => {
    harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/reception?bookingId=b-7', ReceptionPage);
    TestBed.tick();
    element = harness.routeNativeElement as HTMLElement;
    http.match(isHotels).forEach(request => request.flush(buildDeskHotels()));
    http.expectOne('/desk/bookings/b-7').flush(buildDeskBooking({ id: 'b-7' }));
    await waitUntilSettled();

    expect(element.querySelectorAll('ht-reception-card')).toHaveLength(1);
    expect(element.querySelector('[role="status"]')?.textContent?.trim()).toBe(
      RECEPTION_TEXT.opened
    );
    expect(element.querySelector('ht-pager')).toBeNull();
    expect(element.textContent).toContain(RECEPTION_TEXT.openedAll);
  });

  it("F-28 AC-4: a customer's new booking appears in the list without reloading the page @BKG-NTF-001", async () => {
    const notifications = TestBed.inject(NotificationsService);
    notifications.start();
    http.expectOne('/notifications/unread').flush({ count: 0, latestId: 'n-1' });
    const [first] = await open('/reception');
    first!.flush(buildDeskPage([buildDeskBooking({ id: 'b-1' })]));
    await waitUntilSettled();
    expect(element.querySelectorAll('ht-reception-card')).toHaveLength(1);

    document.dispatchEvent(new Event('visibilitychange'));
    http.expectOne('/notifications/unread').flush({ count: 1, latestId: 'n-2' });
    TestBed.tick();
    const [again] = http.match(isList);
    expect(again).toBeDefined();
    again.flush(buildDeskPage([buildDeskBooking({ id: 'b-2' }), buildDeskBooking({ id: 'b-1' })]));
    await waitUntilSettled();

    expect(element.querySelectorAll('ht-reception-card')).toHaveLength(2);
    notifications.stop();
  });

  it("F-28 AC-3: a notification's address shows the booking with the period and the hotel that hold it @BKG-DESK-001", async () => {
    harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(
      '/reception?from=2026-12-10&to=2026-12-13&bookingId=b-7',
      ReceptionPage
    );
    TestBed.tick();
    element = harness.routeNativeElement as HTMLElement;
    http.match(isHotels).forEach(request => request.flush(buildDeskHotels(2)));
    http.expectOne('/desk/bookings/b-7').flush(
      buildDeskBooking({
        id: 'b-7',
        hotel: { ...buildDeskBooking().hotel, id: 'h-2', name: 'Hotel 2' },
      })
    );
    await waitUntilSettled();

    expect(element.querySelectorAll('ht-reception-card')).toHaveLength(1);
    expect(element.querySelector('ht-select-field')?.textContent).toContain('Hotel 2');
    expect(element.querySelector<HTMLInputElement>('ht-date-range-field input')?.value).toContain(
      '10'
    );
  });

  it('F-29 AC-4: no booking found says so and «Скинути» asks every booking again', async () => {
    const [req] = await open('/reception?guest=Нікого');
    req!.flush(buildDeskPage([]));
    await waitUntilSettled();

    expect(element.textContent).toContain(RECEPTION_TEXT.emptyTitle);
    expect(element.querySelector('[role="status"]')?.textContent?.trim()).toBe('0 бронювань');
    findButton(RECEPTION_TEXT.reset)?.click();
    await waitUntilSettled();
    expect(TestBed.inject(Router).url).toBe('/reception');
    http.match(isList).forEach(request => request.flush(buildDeskPage([])));
  });

  it('F-29 AC-4: shows skeleton cards while loading, and a failed request says so with a retry that loads again', async () => {
    const [req] = await open('/reception');
    expect(element.querySelectorAll('ht-skeleton-card').length).toBeGreaterThan(0);
    expect(element.querySelector('ht-booking-grid ul')?.getAttribute('aria-busy')).toBe('true');
    expect(element.querySelector('[role="status"]')).toBeNull();

    req!.flush(null, { status: 500, statusText: 'Server Error' });
    await waitUntilSettled();
    expect(element.textContent).toContain(RECEPTION_TEXT.errorTitle);

    findButton(RECEPTION_TEXT.retry)?.click();
    await waitUntilSettled();
    expect(element.querySelectorAll('ht-skeleton-card').length).toBeGreaterThan(0);
    const [again] = http.match(isList);
    again.flush(buildDeskPage([buildDeskBooking()]));
    await waitUntilSettled();
    expect(element.querySelectorAll('ht-reception-card')).toHaveLength(1);
  });

  it('F-29 AC-4: while it loads there is no count and no «Створити»; a failed request says what failed by its status', async () => {
    const [req] = await open('/reception?bookingId=gone');
    expect(findButton(RECEPTION_TEXT.create)).toBeUndefined();
    expect(element.querySelector('[role="status"]')).toBeNull();
    http
      .match('/desk/bookings/gone')
      .forEach(request => request.flush(null, { status: 404, statusText: 'Not Found' }));
    expect(req).toBeUndefined();
    await waitUntilSettled();

    expect(element.textContent).toContain(RECEPTION_TEXT.notFound);
    expect(findButton(RECEPTION_TEXT.create)).toBeUndefined();
  });

  it('F-29 AC-4: a refused filter says so, not that the connection failed', async () => {
    const [req] = await open('/reception');
    req!.flush(null, { status: 422, statusText: 'Unprocessable Entity' });
    await waitUntilSettled();

    expect(element.textContent).toContain(RECEPTION_TEXT.filterRefused);
    expect(element.textContent).not.toContain(RECEPTION_TEXT.errorHint);
  });

  it('F-29 AC-3: the «Ще» button says it opens a menu', async () => {
    const [req] = await open('/reception');
    req!.flush(buildDeskPage([buildDeskBooking()]));
    await waitUntilSettled();

    expect(findButton(RECEPTION_TEXT.more)?.getAttribute('aria-haspopup')).toBe('menu');
  });

  it('F-29 AC-6: the cards lie in one grid of the design: one column, two from md, three from xl', async () => {
    const [req] = await open('/reception');
    req!.flush(buildDeskPage([buildDeskBooking()]));
    await waitUntilSettled();

    const grid = element.querySelector('ht-booking-grid ul') as HTMLElement;
    expect(grid.className).toContain('grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3');
    expect(element.querySelector('ht-booking-card article')?.className).toContain('h-full');
  });
});
