import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { LOCALE_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { By } from '@angular/platform-browser';
import { Router, provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Amenity } from '@shared/api/generated/api-models';
import { setFakeBrowserApis } from '@shared/testing/set-fake-browser-apis';
import { PriceFilter } from '@shared/ui/price-filter/price-filter';
import { PRICE_FILTER_TEXT } from '@shared/ui/price-filter/price-filter.constants';
import { SelectField } from '@shared/ui/select-field/select-field';
import { STAY_ERROR_TEXT } from '@shared/models/stay-error.constants';
import { StayErrorKind } from '@shared/models/stay-error-kind.enum';
import { toIsoDate } from '@shared/utils/to-iso-date.util';
import { DestinationsEndpoint } from '@shared/models/destinations-endpoint.enum';
import { HotelsEndpoint } from './models/hotels-endpoint.enum';
import { HOTELS_TEXT } from './models/hotels.constants';
import { HotelsPage } from './hotels-page';
import { buildHotelCard, buildHotelPage } from './testing/build-hotel-card';

const findDay = (days: number): string => toIsoDate(new Date(Date.now() + days * 86_400_000));

describe('HotelsPage', () => {
  let http: HttpTestingController;
  let harness: RouterTestingHarness;
  let element: HTMLElement;

  const isSearch = (request: { url: string }): boolean => request.url === HotelsEndpoint.Search;
  const flushDestinations = (): void => {
    http
      .match(request => request.url === DestinationsEndpoint.List)
      .forEach(request => request.flush({ items: [], total: 0, page: 0, size: 100 }));
  };

  /** Opens the page at an address and gives the search's request, still unanswered; the destinations come, or fail. */
  async function open(url: string, destinationsFail = false) {
    harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(url, HotelsPage);
    TestBed.tick();
    element = harness.routeNativeElement as HTMLElement;
    if (destinationsFail)
      http
        .match(request => request.url === DestinationsEndpoint.List)
        .forEach(request => request.flush(null, { status: 500, statusText: 'Server Error' }));
    flushDestinations();
    return http.match(isSearch);
  }

  /** Lets the page and its resources run; `whenStable` would wait for a request nobody has answered yet. */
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
    await TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        { provide: LOCALE_ID, useValue: PRODUCT_CONFIG.identity.locale },
        provideHttpClientTesting(),
        provideRouter([{ path: 'hotels', component: HotelsPage }], withComponentInputBinding()),
      ],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.match(isSearch).forEach(request => request.flush(buildHotelPage([])));
    flushDestinations();
    http.verify();
  });

  it('F-19 AC-1: a visitor sees the hotels of the first page, the total in words and the pager @BKG-RES-002', async () => {
    const [req] = await open('/hotels');
    expect(req!.request.params.get('page')).toBe('0');
    expect(req!.request.params.get('size')).toBe('10');
    req!.flush(
      buildHotelPage([buildHotelCard(), buildHotelCard({ id: 'h-2', name: 'City Garden' })], 24)
    );
    await waitUntilSettled();

    expect(element.querySelectorAll('ht-hotel-card')).toHaveLength(2);
    expect(element.querySelector('[role="status"]')?.textContent?.trim()).toBe(
      'Знайдено 24 готелі'
    );
    expect(element.querySelector('ht-pager')?.textContent).toContain('3');
    expect(element.querySelectorAll('h1')).toHaveLength(1);
  });

  it('F-19 AC-2: the address says the search: the same address asks the API for the same hotels @BKG-RES-002', async () => {
    const stay = `checkIn=${findDay(3)}&checkOut=${findDay(5)}`;
    const [req] = await open(
      `/hotels?city=Львів&${stay}&guests=2&priceFrom=500&priceTo=2000&amenities=wifi&amenities=pool&sort=price,asc&page=2`
    );
    const { params } = req!.request;
    expect(params.get('city')).toBe('Львів');
    expect(params.get('checkIn')).toBe(findDay(3));
    expect(params.get('guests')).toBe('2');
    expect(params.getAll('amenities')).toEqual(['wifi', 'pool']);
    expect([params.get('priceFrom'), params.get('priceTo')]).toEqual(['500', '2000']);
    expect(params.get('sort')).toBe('price,asc');
    expect(params.get('page')).toBe('1');
    req!.flush(buildHotelPage([buildHotelCard()], 11));
  });

  it('F-19 AC-2: lists exactly the hotels the API names for the stay, none added or dropped by the client @BKG-INV-001', async () => {
    const [req] = await open(`/hotels?checkIn=${findDay(3)}&checkOut=${findDay(5)}&guests=2`);
    expect(req!.request.params.get('checkIn')).toBe(findDay(3));
    expect(req!.request.params.get('checkOut')).toBe(findDay(5));
    req!.flush(
      buildHotelPage([
        buildHotelCard({ id: 'h-1' }),
        buildHotelCard({ id: 'h-2', name: 'City Garden' }),
      ])
    );
    await waitUntilSettled();

    const names = [...element.querySelectorAll('ht-hotel-card h3')].map(title =>
      title.textContent?.trim()
    );
    expect(names).toEqual(['Forest Lodge', 'City Garden']);
  });

  it('F-19 AC-2: choosing a sort and applying a price go to a new address on the first page', async () => {
    const [first] = await open('/hotels?page=2');
    first!.flush(buildHotelPage([buildHotelCard()], 30));
    await waitUntilSettled();

    const sort = harness.fixture.debugElement.queryAll(By.directive(SelectField))[1];
    (sort?.componentInstance as SelectField).value.set('price,asc');
    await waitUntilSettled();
    expect(TestBed.inject(Router).url).toBe('/hotels?sort=price,asc');
    http.match(isSearch).forEach(req => req.flush(buildHotelPage([buildHotelCard()], 30)));
    await waitUntilSettled();

    const price = harness.fixture.debugElement.query(By.directive(PriceFilter));
    (price.componentInstance as PriceFilter).applied.emit({ from: 100, to: 900 });
    await waitUntilSettled();
    expect(TestBed.inject(Router).url).toBe('/hotels?priceFrom=100&priceTo=900&sort=price,asc');
    http.match(isSearch).forEach(req => req.flush(buildHotelPage([])));
  });

  it('F-19 AC-3: a card shows the hotel, its stars in words, the score, the price and a link with the stay and guests', async () => {
    const stay = `checkIn=${findDay(3)}&checkOut=${findDay(5)}`;
    const [req] = await open(`/hotels?${stay}&guests=2`);
    req!.flush(
      buildHotelPage([
        buildHotelCard({ amenities: [Amenity.Wifi, Amenity.Parking] }),
        buildHotelCard({ id: 'h-2', name: 'Hotel Carpathia', score: null, reviewCount: null }),
      ])
    );
    await waitUntilSettled();

    const [card, bare] = [...element.querySelectorAll('ht-hotel-card')];
    expect(card!.textContent).toContain('Forest Lodge');
    expect(card!.textContent).toContain('4 зірки');
    expect(card!.textContent).toContain('Яремче, Україна');
    expect(card!.textContent).toContain('4,6');
    expect(card!.textContent).toContain('Чудово');
    expect(card!.textContent).toContain('128 відгуків');
    expect(card!.textContent).toContain('Wi-Fi');
    expect(card!.textContent).toMatch(/від\s+3\s?200\s*₴\s*\/ ніч/);
    expect(bare!.querySelector('ht-score')).toBeNull();
    const link = card!.querySelector('a') as HTMLAnchorElement;
    expect(link.getAttribute('href')).toBe(
      `/hotels/h-1?checkIn=${findDay(3)}&checkOut=${findDay(5)}&guests=2`
    );
    expect(link.getAttribute('aria-label')).toBe('Переглянути Forest Lodge');
  });

  it('F-19 AC-4: dates past the booking window show the reason at the dates and send no request @BKG-INV-003', async () => {
    const requests = await open(`/hotels?checkIn=${findDay(400)}&checkOut=${findDay(402)}`);
    await waitUntilSettled();

    expect(requests).toHaveLength(0);
    const reasons = [...element.querySelectorAll('[role="alert"]')].map(alert =>
      alert.textContent?.trim()
    );
    expect(reasons).toContain(STAY_ERROR_TEXT[StayErrorKind.Limits]);
    expect(element.querySelector('ht-hotel-card')).toBeNull();
  });

  it('F-19 AC-4: a 422 of the API names its field and shows its reason there @BKG-INV-002', async () => {
    const [req] = await open('/hotels?guests=99');
    req!.flush(
      {
        title: 'Unprocessable',
        status: 422,
        errors: [{ field: 'guests', message: 'must be <= 15' }],
      },
      { status: 422, statusText: 'Unprocessable Entity' }
    );
    await waitUntilSettled();

    expect(element.textContent).toContain(HOTELS_TEXT.guestsInvalid);
    expect(element.textContent).not.toContain('must be <= 15');
    expect(element.querySelector('ht-error-state')).toBeNull();
  });

  it('F-19 AC-4: a 422 on the price keeps the filters, draws the reason at the price and lets the person fix it', async () => {
    const [req] = await open('/hotels?priceFrom=900&priceTo=100');
    req!.flush(
      {
        title: 'Unprocessable',
        status: 422,
        errors: [{ field: 'priceTo', message: 'not less than priceFrom' }],
      },
      { status: 422, statusText: 'Unprocessable Entity' }
    );
    await waitUntilSettled();

    const filter = element.querySelector('ht-price-filter');
    expect(filter?.querySelector('[aria-invalid="true"]')).not.toBeNull();
    expect(filter?.querySelector('[role="alert"]')?.textContent?.trim()).toBe(
      PRICE_FILTER_TEXT.wrong
    );
    expect(element.textContent).not.toContain('not less than priceFrom');
    expect(element.querySelector('ht-error-state')).toBeNull();
    expect(findButton(HOTELS_TEXT.reset)).toBeDefined();

    (
      harness.fixture.debugElement.query(By.directive(PriceFilter)).componentInstance as PriceFilter
    ).applied.emit({ from: 100, to: 900 });
    await waitUntilSettled();
    expect(TestBed.inject(Router).url).toBe('/hotels?priceFrom=100&priceTo=900');
    expect(http.match(isSearch)).toHaveLength(1);
  });

  it('F-19 AC-5: says why the destination offers nothing when its list could not be loaded', async () => {
    const [req] = await open('/hotels', true);
    req!.flush(buildHotelPage([buildHotelCard()]));
    await waitUntilSettled();

    expect(element.textContent).toContain(HOTELS_TEXT.destinationsFailed);
    expect(element.querySelectorAll('ht-hotel-card')).toHaveLength(1);
  });

  it('F-19 AC-5: an empty answer says so, and the reset clears the destination, dates, guests, price and amenities', async () => {
    const stay = `checkIn=${findDay(3)}&checkOut=${findDay(5)}`;
    const [req] = await open(
      `/hotels?city=Львів&${stay}&guests=3&priceTo=900&amenities=spa&sort=price,asc`
    );
    req!.flush(buildHotelPage([]));
    await waitUntilSettled();

    expect(element.querySelector('ht-empty-state')?.textContent).toContain(HOTELS_TEXT.emptyTitle);
    expect(element.querySelector('[role="status"]')?.textContent?.trim()).toBe(
      'Знайдено 0 готелів'
    );
    expect(findButton(HOTELS_TEXT.reset)).toBeDefined();
    (element.querySelector('ht-empty-state button') as HTMLButtonElement).click();
    await waitUntilSettled();
    expect(TestBed.inject(Router).url).toBe('/hotels?sort=price,asc');
    http.match(isSearch).forEach(request => request.flush(buildHotelPage([])));
  });

  it("F-19 AC-5: while the search runs the button is busy and skeleton cards show in the list's place", async () => {
    await open('/hotels');
    await waitUntilSettled();

    expect(element.querySelectorAll('ht-skeleton-card')).toHaveLength(4);
    expect(element.querySelector('[role="status"] .sr-only')?.textContent).toBe(
      HOTELS_TEXT.loading
    );
    expect(findButton(HOTELS_TEXT.search)?.disabled).toBe(true);
  });

  it('F-19 AC-5: a failed request says what failed and the retry asks again, showing the loading', async () => {
    const [req] = await open('/hotels?city=Львів');
    req!.flush(null, { status: 500, statusText: 'Server Error' });
    await waitUntilSettled();

    expect(element.querySelector('ht-error-state')?.textContent).toContain(HOTELS_TEXT.errorTitle);
    (element.querySelector('ht-error-state button') as HTMLButtonElement).click();
    await waitUntilSettled();
    expect(element.querySelector('ht-error-state')).toBeNull();
    const [again] = http.match(isSearch);
    expect(again!.request.params.get('city')).toBe('Львів');
    again!.flush(buildHotelPage([buildHotelCard()]));
  });

  it("F-19 AC-5: the filters' reset shows only while a filter is chosen", async () => {
    const [first] = await open('/hotels');
    first!.flush(buildHotelPage([buildHotelCard()]));
    await waitUntilSettled();
    expect(findButton(HOTELS_TEXT.reset)).toBeUndefined();

    await harness.navigateByUrl('/hotels?priceFrom=100', HotelsPage);
    http.match(isSearch).forEach(req => req.flush(buildHotelPage([buildHotelCard()])));
    await waitUntilSettled();
    expect(findButton(HOTELS_TEXT.reset)).toBeDefined();
  });
});
