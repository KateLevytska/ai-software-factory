import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { Component, LOCALE_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { HomePage } from './home-page';

import { HOME_TEXT } from './models/home.constants';
import { PopularHotelsEndpoint } from './models/popular-hotels-endpoint.enum';
import { buildPopularHotel, buildPopularHotelList } from './testing/build-popular-hotel';

/** A page that stands for the hotels' pages in the specs of the links. */
@Component({ selector: 'ht-home-stub-page', template: '' })
class HomeStubPage {}

describe('HomePage', () => {
  let http: HttpTestingController;
  let harness: RouterTestingHarness;
  let element: HTMLElement;

  const isList = (request: { url: string }): boolean => request.url === PopularHotelsEndpoint.List;

  /** Opens the page and gives the popular hotels' request, still unanswered. */
  async function open() {
    harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/', HomePage);
    TestBed.tick();
    element = harness.routeNativeElement as HTMLElement;
    return http.expectOne(isList);
  }

  /** Lets the page and its resource run; `whenStable` would wait for a request nobody has answered. */
  const waitUntilSettled = async (): Promise<void> => {
    TestBed.tick();
    await new Promise(resolve => setTimeout(resolve));
    TestBed.tick();
    harness.detectChanges();
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: LOCALE_ID, useValue: PRODUCT_CONFIG.identity.locale },
        provideRouter([
          { path: '', component: HomePage },
          { path: 'hotels', component: HomeStubPage },
          { path: 'hotels/:id', component: HomeStubPage },
        ]),
      ],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.match(isList).forEach(request => request.flush(buildPopularHotelList([])));
    http.verify();
  });

  it('F-20 AC-1: shows the banner with one action to the search of hotels and one to the hotels list', async () => {
    const req = await open();
    req.flush(buildPopularHotelList([]));
    await waitUntilSettled();

    expect(element.querySelector('h1')?.getAttribute('aria-label')).toBe(HOME_TEXT.title);
    const actions = [...element.querySelectorAll<HTMLAnchorElement>('ht-link-button a')];
    expect(actions.map(link => link.textContent?.trim())).toEqual([
      HOME_TEXT.search,
      HOME_TEXT.hotels,
    ]);
    expect(actions.map(link => link.getAttribute('href'))).toEqual(['/hotels', '/hotels']);
  });

  it('F-20 AC-1: the first action is the only filled one and a click on it opens the hotels list', async () => {
    const req = await open();
    req.flush(buildPopularHotelList([]));
    await waitUntilSettled();

    const [search, list] = element.querySelectorAll<HTMLAnchorElement>('ht-link-button a');
    expect(search!.className).not.toBe(list!.className);
    search!.click();
    await waitUntilSettled();
    expect(TestBed.inject(Router).url).toBe('/hotels');
  });

  it('F-20 AC-1: asks for the configured number of hotels and shows them in the order of the API @BKG-HOME-001', async () => {
    const req = await open();
    expect(req.request.params.get('limit')).toBe(String(PRODUCT_CONFIG.domain.pages.popularHotels));
    req.flush(
      buildPopularHotelList([
        buildPopularHotel({ id: 'c', name: 'Charlie' }),
        buildPopularHotel({ id: 'a', name: 'Alpha' }),
        buildPopularHotel({ id: 'b', name: 'Bravo' }),
      ])
    );
    await waitUntilSettled();

    const names = [...element.querySelectorAll('ht-hotel-card h3')].map(heading =>
      heading.textContent?.trim()
    );
    expect(names).toEqual(['Charlie', 'Alpha', 'Bravo']);
  });

  it('F-20 AC-2: a card shows the stars, name, city and the free rooms in words with the plural, and no number of bookings @BKG-HOME-001', async () => {
    const req = await open();
    req.flush(
      buildPopularHotelList([
        buildPopularHotel({ id: 'h-1', stars: 5, freeRoomsTonight: 3 }),
        buildPopularHotel({ id: 'h-2', name: 'Hotel Carpathia', freeRoomsTonight: 0 }),
      ])
    );
    await waitUntilSettled();

    const [first, second] = element.querySelectorAll('ht-hotel-card');
    const firstText = first!.textContent!.replace(/\s+/g, ' ');
    expect(firstText).toContain('5 зірок');
    expect(firstText).toContain('Forest Lodge');
    expect(firstText).toContain('Яремче');
    expect(firstText).toContain('3 вільні номери сьогодні');
    expect(second!.textContent).toContain(HOME_TEXT.noFreeRooms);
    expect(element.textContent).not.toMatch(/бронювань|bookings/i);
  });

  it('F-20 AC-2: a card opens the hotel’s page, and a hotel without a photo shows the default picture', async () => {
    const req = await open();
    req.flush(buildPopularHotelList([buildPopularHotel({ id: 'h-9' })]));
    await waitUntilSettled();

    const arrow = element.querySelector<HTMLAnchorElement>('ht-hotel-card a')!;
    expect(arrow.getAttribute('href')).toBe('/hotels/h-9');
    expect(element.querySelector('ht-hotel-card img')?.getAttribute('src')).toContain(
      'placeholder.svg'
    );
    arrow.click();
    await waitUntilSettled();
    expect(TestBed.inject(Router).url).toBe('/hotels/h-9');
  });

  it('F-20 AC-3: shows skeleton cards announced as loading until the answer comes', async () => {
    const req = await open();
    await waitUntilSettled();

    expect(element.querySelectorAll('ht-skeleton-card')).toHaveLength(4);
    expect(element.querySelector('[role="status"]')?.textContent).toContain(HOME_TEXT.loading);
    expect(element.querySelector('h1')).not.toBeNull();
    req.flush(buildPopularHotelList([buildPopularHotel()]));
    await waitUntilSettled();
    expect(element.querySelectorAll('ht-skeleton-card')).toHaveLength(0);
  });

  it('F-20 AC-3: shows the empty state with the link to all hotels when no hotel is popular yet', async () => {
    const req = await open();
    req.flush(buildPopularHotelList([]));
    await waitUntilSettled();

    expect(element.querySelectorAll('ht-hotel-card')).toHaveLength(0);
    const empty = element.querySelector('ht-empty-state') as HTMLElement;
    expect(empty.textContent).toContain(HOME_TEXT.emptyTitle);
    expect(empty.querySelector('a')?.getAttribute('href')).toBe('/hotels');
  });

  it('F-20 AC-3: shows a failed request with the page’s own words and a retry that asks again', async () => {
    const req = await open();
    req.flush({ detail: 'boom' }, { status: 500, statusText: 'Server Error' });
    await waitUntilSettled();

    const failed = element.querySelector('ht-error-state') as HTMLElement;
    expect(failed.textContent).toContain(HOME_TEXT.errorTitle);
    expect(failed.textContent).not.toContain('boom');
    expect(element.querySelector('h1')).not.toBeNull();

    failed.querySelector('button')!.click();
    await waitUntilSettled();
    expect(element.querySelectorAll('ht-skeleton-card')).toHaveLength(4);
    http.expectOne(isList).flush(buildPopularHotelList([buildPopularHotel()]));
    await waitUntilSettled();
    expect(element.querySelectorAll('ht-hotel-card')).toHaveLength(1);
  });

  it('F-20 AC-3: the banner’s letters rise one after another, hidden from assistive technology, and stand still under reduced motion', async () => {
    const req = await open();
    req.flush(buildPopularHotelList([]));
    await waitUntilSettled();

    const letters = element.querySelectorAll<HTMLElement>('h1 span[aria-hidden="true"] span span');
    expect(letters.length).toBe(HOME_TEXT.title.replace(/ /g, '').length);
    for (const letter of letters) {
      expect(letter.classList.contains('animate-rise-in')).toBe(true);
      expect(letter.classList.contains('motion-reduce:animate-none')).toBe(true);
    }
    expect(letters[0]!.style.animationDelay).toBe('0ms');
    expect(letters[1]!.style.animationDelay).toBe('40ms');
    expect(
      [...element.querySelectorAll('h1 span[aria-hidden="true"]')].map(span =>
        span.textContent?.replace(/\s+/g, ' ').trim()
      )
    ).toEqual([HOME_TEXT.title]);
  });
});
