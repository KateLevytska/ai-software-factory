import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { LOCALE_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Router, provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { STAY_ERROR_TEXT } from '@shared/models/stay-error.constants';
import { StayErrorKind } from '@shared/models/stay-error-kind.enum';
import { setFakeBrowserApis } from '@shared/testing/set-fake-browser-apis';
import { STEPPER_FIELD_TEXT } from '@shared/ui/stepper-field/stepper-field.constants';
import { formatPrice } from '@shared/utils/format-price.util';
import { toIsoDate } from '@shared/utils/to-iso-date.util';
import { buildRoomOffer, buildRoomPage } from '@shared/testing/build-room-offer';
import { HotelPage } from './hotel-page';
import { HOTEL_TEXT } from './models/hotel.constants';
import { MAP_LINK, buildHotelDetails } from './testing/build-hotel-details';

const MS_PER_DAY = 86_400_000;
const findDay = (days: number): string => toIsoDate(new Date(Date.now() + days * MS_PER_DAY));
const STAY = `checkIn=${findDay(3)}&checkOut=${findDay(6)}`;
const LOCALE = PRODUCT_CONFIG.identity.locale;
const CURRENCY = PRODUCT_CONFIG.identity.currency;
const NOT_FOUND = { status: 404, statusText: 'Not Found' };
const SERVER_ERROR = { status: 500, statusText: 'Server Error' };

describe('HotelPage', () => {
  let http: HttpTestingController;
  let harness: RouterTestingHarness;
  let element: HTMLElement;

  const isHotel = (request: { url: string }): boolean => request.url === '/hotels/h-1';
  const isRooms = (request: { url: string }): boolean => request.url === '/hotels/h-1/rooms';

  /** Lets the page and its resources run; `whenStable` would wait for a request nobody has answered yet. */
  const waitUntilSettled = async (): Promise<void> => {
    TestBed.tick();
    await new Promise(resolve => setTimeout(resolve));
    TestBed.tick();
    harness.detectChanges();
  };

  /** Opens the page at an address and answers the hotel's request; the rooms' request, if any, is returned unanswered. */
  async function open(query = '', hotel: object | null = buildHotelDetails(), failure?: object) {
    harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(`/hotels/h-1${query}`, HotelPage);
    TestBed.tick();
    element = harness.routeNativeElement as HTMLElement;
    http.expectOne(isHotel).flush(hotel, failure);
    await waitUntilSettled();
    return http.match(isRooms);
  }
  const findButton = (name: string): HTMLButtonElement | undefined =>
    [...element.querySelectorAll('button')].find(button => button.textContent?.includes(name));

  beforeEach(async () => {
    setFakeBrowserApis();
    await TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: LOCALE_ID, useValue: LOCALE },
        provideRouter(
          [{ path: 'hotels/:hotelId', component: HotelPage }],
          withComponentInputBinding()
        ),
      ],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    vi.useRealTimers();
    http.match(isRooms).forEach(request => request.flush(buildRoomPage([])));
    http.verify();
  });

  it('F-21 AC-1: a visitor sees the name as the page’s h1 with its stars, the place, the description, the amenities in words and the score @BKG-RES-001', async () => {
    await open();
    expect(element.querySelectorAll('h1')).toHaveLength(1);
    expect(element.querySelector('h1')?.textContent).toBe('Forest Lodge');
    const text = element.textContent ?? '';
    for (const part of ['4 зірки', 'Яремче, Україна', 'Дерев’яний готель', 'Wi-Fi', 'Паркінг'])
      expect(text).toContain(part);
    expect(element.querySelector('ht-score')?.textContent).toContain('4,6');
    const map = element.querySelector('a[target="_blank"]');
    expect(map?.getAttribute('href')).toBe(MAP_LINK);
  });

  it('F-21 AC-1: a hotel without reviews shows no score @BKG-REV-001', async () => {
    await open('', buildHotelDetails({ score: null, reviewCount: null }));
    expect(element.querySelector('ht-score')).toBeNull();
  });

  it('F-21 AC-2: an unknown id says the hotel was not found and leads to the hotels', async () => {
    await open('', null, NOT_FOUND);
    expect(element.textContent).toContain(HOTEL_TEXT.notFoundTitle);
    expect(element.querySelector('ht-hotel-overview')).toBeNull();
    expect(element.querySelector('a')?.getAttribute('href')).toBe('/hotels');
  });

  it('F-21 AC-2: a hotel that could not be read says so and asks again on «Повторити»', async () => {
    await open('', null, SERVER_ERROR);
    expect(element.textContent).toContain(HOTEL_TEXT.hotelErrorTitle);
    findButton(HOTEL_TEXT.retry)?.click();
    TestBed.tick();
    http.expectOne(isHotel).flush(buildHotelDetails());
    await waitUntilSettled();
    expect(element.querySelector('h1')?.textContent).toBe('Forest Lodge');
  });

  it('F-21 AC-3: the stay, guests, rooms and category of the address fill the search and ask the API for the same rooms @BKG-RES-001', async () => {
    const [req] = await open(`?${STAY}&guests=2&rooms=3%2B&category=DOUBLE`);
    const { params } = req!.request;
    expect(params.get('checkIn')).toBe(findDay(3));
    expect(params.get('guests')).toBe('2');
    expect(params.get('rooms')).toBe('3+');
    expect(params.get('category')).toBe('DOUBLE');
    const fields = [...element.querySelectorAll('ht-stepper-field output')].map(field =>
      field.textContent?.replace(/\s/g, ' ')
    );
    expect(fields).toEqual(['2 гості', '3+ кімнат']);
    expect(element.querySelector('ht-select-field')?.textContent).toContain('Двомісний');
  });

  it('F-43 AC-1: the room-count filter says кімнати, never номери @BKG-RES-003', async () => {
    await open(`?${STAY}&rooms=1`);
    const rooms = element.querySelectorAll('ht-stepper-field output')[1];
    expect(rooms?.textContent?.replace(/\s/g, ' ')).toBe('1 кімната');
    expect(HOTEL_TEXT.anyRooms).toBe('Усі кімнати');
    expect(HOTEL_TEXT.roomsInvalid).toContain('кімнати');
    expect(HOTEL_TEXT.roomsInvalid).not.toContain('номер');
  });

  it('F-43 AC-2: the open calendar lies over the page and no ancestor up to the page clips it', async () => {
    await open(`?${STAY}`);
    element.querySelector<HTMLInputElement>('ht-date-range-field input')?.click();
    await waitUntilSettled();
    const panel = element.querySelector<HTMLElement>('ht-date-range-field [role="dialog"]');
    expect(panel).not.toBeNull();
    expect(panel?.querySelector('table, [role="grid"]')).not.toBeNull();
    // Over the page, not in the search row: it must not push the rooms down (DEF-DS-05).
    expect(panel?.className).toContain('lg:absolute');
    const clippers: string[] = [];
    for (let node = panel?.parentElement; node && node !== element; node = node.parentElement) {
      const { overflowX, overflowY } = getComputedStyle(node);
      const clips = [overflowX, overflowY].some(value => value !== 'visible');
      if (clips || /\boverflow-(hidden|clip|auto|scroll)\b/.test(node.className))
        clippers.push(node.tagName.toLowerCase());
    }
    expect(clippers).toEqual([]);
  });

  it('F-21 AC-3: «Знайти» puts the changed search in the address and asks again @BKG-RES-001', async () => {
    const [first] = await open(`?${STAY}&guests=2`);
    first!.flush(buildRoomPage([buildRoomOffer()]));
    await waitUntilSettled();
    const more = element.querySelector(
      `ht-stepper-field button[aria-label="${STEPPER_FIELD_TEXT.more}"]`
    );
    (more as HTMLButtonElement).click();
    await waitUntilSettled();
    findButton(HOTEL_TEXT.search)?.click();
    await waitUntilSettled();

    expect(TestBed.inject(Router).url).toContain('guests=3');
    const [next] = http.match(isRooms);
    expect(next?.request.params.get('guests')).toBe('3');
  });

  it('F-21 AC-4: a room’s card shows the name, category, facts, features and the prices of the night and of the stay in the API’s order @BKG-RES-001', async () => {
    const [req] = await open(`?${STAY}`);
    req!.flush(
      buildRoomPage([
        buildRoomOffer(),
        buildRoomOffer({ id: 'r-2', name: 'Сімейний люкс', photos: [], roomsCount: 2 }),
      ])
    );
    await waitUntilSettled();

    const cards = [...element.querySelectorAll('ht-room-card')];
    expect(cards).toHaveLength(2);
    expect(element.querySelector('[role="status"]')?.textContent?.trim()).toBe('Знайдено 2 номери');
    const first = cards[0]?.textContent?.replace(/\s+/g, ' ') ?? '';
    for (const part of [
      'Номер із видом на ліс',
      'Двомісний',
      '1 кімната · 2 гості · 22 м²',
      'Wi-Fi',
      'Балкон',
      formatPrice(3200, CURRENCY, LOCALE),
      formatPrice(9600, CURRENCY, LOCALE),
      '3 ночі',
    ])
      expect(first).toContain(part.replace(/\s+/g, ' '));
    expect(cards[1]?.textContent).toContain('Сімейний люкс');
    expect(cards[1]?.querySelector('img')?.getAttribute('src')).toContain('placeholder');
  });

  it('F-21 AC-3: lists exactly the rooms the API answered for the stay, never its own availability @BKG-INV-001', async () => {
    const [req] = await open(`?${STAY}`);
    req!.flush(buildRoomPage([buildRoomOffer({ id: 'r-7' })]));
    await waitUntilSettled();
    expect(element.querySelectorAll('ht-room-card')).toHaveLength(1);
    expect(req!.request.params.get('checkOut')).toBe(findDay(6));
  });

  it('F-21 AC-3: sends the stay as the date parts chosen, never shifted by the browser’s zone @BKG-INV-004', async () => {
    const [req] = await open(`?${STAY}`);
    expect([req!.request.params.get('checkIn'), req!.request.params.get('checkOut')]).toEqual([
      findDay(3),
      findDay(6),
    ]);
  });

  it('F-21 AC-5: a stay outside the booking window shows the reason at the dates and sends no request @BKG-INV-003', async () => {
    const requests = await open(`?checkIn=${findDay(400)}&checkOut=${findDay(403)}`);
    expect(requests).toHaveLength(0);
    expect(element.querySelector('ht-date-range-field')?.textContent).toContain(
      STAY_ERROR_TEXT[StayErrorKind.Limits]
    );
    expect(element.querySelector('ht-room-card')).toBeNull();
  });

  it('F-21 AC-3: a search that chose no number of rooms asks for every unit: no `rooms` in the request or the address @BKG-RES-001', async () => {
    const [req] = await open(`?${STAY}`);
    expect(req!.request.params.has('rooms')).toBe(false);
    expect(req!.request.params.get('guests')).toBe('1');
    const stepper = element.querySelectorAll('ht-stepper-field output')[1];
    expect(stepper?.textContent?.trim()).toBe(HOTEL_TEXT.anyRooms);
  });

  it('F-21 AC-5: a 422 naming the rooms shows the reason at that field, not an empty page @BKG-RES-001', async () => {
    const [req] = await open(`?${STAY}&rooms=2`);
    const problem = {
      type: 't',
      title: 'x',
      status: 422,
      errors: [{ field: 'rooms', message: 'm' }],
    };
    req!.flush(problem, { status: 422, statusText: 'Unprocessable' });
    await waitUntilSettled();
    expect(element.querySelectorAll('ht-stepper-field')[1]?.textContent).toContain(
      HOTEL_TEXT.roomsInvalid
    );
    expect(element.querySelector('ht-room-card')).toBeNull();
  });

  it('F-21 AC-5: guests the form already knows are wrong send no request and show their reason at the field @BKG-INV-002', async () => {
    const requests = await open(`?${STAY}&guests=0`);
    expect(requests).toHaveLength(0);
    expect(element.querySelector('ht-stepper-field')?.textContent).toContain(
      HOTEL_TEXT.guestsInvalid
    );
  });

  it('F-21 AC-5: counts the stay’s window by the hotel’s own day: just after midnight there, yesterday of the browser is already past @BKG-INV-004', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-02T10:30:00Z'));
    const hotel = buildHotelDetails({ timeZone: 'Pacific/Kiritimati' });
    const past = await open('?checkIn=2026-12-02&checkOut=2026-12-04', hotel);
    expect(past).toHaveLength(0);
    expect(element.querySelector('ht-date-range-field')?.textContent).toContain(
      STAY_ERROR_TEXT[StayErrorKind.Past]
    );
  });

  it('F-21 AC-5: a stay that starts on the hotel’s own today is searched @BKG-INV-004', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-02T10:30:00Z'));
    const hotel = buildHotelDetails({ timeZone: 'Pacific/Kiritimati' });
    const [req] = await open('?checkIn=2026-12-03&checkOut=2026-12-05', hotel);
    expect(req?.request.params.get('checkIn')).toBe('2026-12-03');
  });

  it('F-21 AC-5: without dates it asks for them and sends no request', async () => {
    const requests = await open();
    expect(requests).toHaveLength(0);
    expect(element.textContent).toContain(HOTEL_TEXT.noDatesTitle);
  });

  it('F-21 AC-5: no free room says so and suggests changing the dates @BKG-RES-001', async () => {
    const [req] = await open(`?${STAY}`);
    req!.flush(buildRoomPage([]));
    await waitUntilSettled();
    expect(element.textContent).toContain(HOTEL_TEXT.emptyTitle);
    expect(element.textContent).toContain('Змініть дати');
  });

  it('F-21 AC-5: a failed request shows its message and a retry that asks again', async () => {
    const [req] = await open(`?${STAY}`);
    req!.flush(null, SERVER_ERROR);
    await waitUntilSettled();
    expect(element.textContent).toContain(HOTEL_TEXT.errorTitle);
    findButton(HOTEL_TEXT.retry)?.click();
    await waitUntilSettled();
    const [again] = http.match(isRooms);
    expect(again).toBeDefined();
    again!.flush(buildRoomPage([buildRoomOffer()]));
    await waitUntilSettled();
    expect(element.querySelectorAll('ht-room-card')).toHaveLength(1);
  });

  it('F-21 AC-5: a 422 of the API names the guests and shows the reason at that field @BKG-INV-002', async () => {
    const [req] = await open(`?${STAY}&guests=2`);
    const problem = {
      type: 't',
      title: 'x',
      status: 422,
      errors: [{ field: 'guests', message: 'm' }],
    };
    req!.flush(problem, { status: 422, statusText: 'Unprocessable' });
    await waitUntilSettled();
    expect(element.querySelector('ht-stepper-field')?.textContent).toContain(
      HOTEL_TEXT.guestsInvalid
    );
    expect(element.querySelector('ht-room-card')).toBeNull();
  });
});
