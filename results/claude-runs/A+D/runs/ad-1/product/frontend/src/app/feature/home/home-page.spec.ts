import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { CatalogEndpoint } from '@shared/models/catalog-endpoint.enum';
import { HomePage } from './home-page';
import { HOME_TEXT } from './models/home.constants';

const HOTELS = [
  {
    id: 'h-1',
    name: 'Forest Lodge',
    city: 'Яремче',
    stars: 4,
    photoUrl: '/samples/cards/card-1.webp',
    freeRoomsTonight: 3,
  },
  { id: 'h-2', name: 'Sea View', city: 'Одеса', stars: 5, photoUrl: null, freeRoomsTonight: 0 },
];

describe('HomePage', () => {
  let fixture: ComponentFixture<HomePage>;
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HomePage],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    fixture = TestBed.createComponent(HomePage);
    http = TestBed.inject(HttpTestingController);
    TestBed.tick();
  });

  afterEach(() => http.verify());

  it('F-03 AC-1: shows the banner heading and a card per popular hotel with its facts @BKG-HOME-001', async () => {
    http.expectOne(req => req.url === CatalogEndpoint.PopularHotels).flush({ items: HOTELS });
    await fixture.whenStable();
    const element: HTMLElement = fixture.nativeElement;
    expect(element.querySelector('h1')?.textContent).toContain(HOME_TEXT.title);
    expect(element.querySelectorAll('ht-photo-card')).toHaveLength(2);
    expect(element.textContent).toContain('Forest Lodge');
    expect(element.textContent).toContain(HOME_TEXT.freeTonight(3));
    expect(element.textContent).toContain(HOME_TEXT.freeTonight(0));
    expect(element.textContent).toContain(HOME_TEXT.stars(5));
    expect(element.querySelector('ht-photo-card a')?.getAttribute('href')).toBe('/hotels/h-1');
  });

  it('F-03 AC-2: a failed read offers to try again', async () => {
    http
      .expectOne(req => req.url === CatalogEndpoint.PopularHotels)
      .flush(null, { status: 500, statusText: 'Error' });
    await fixture.whenStable();
    const element: HTMLElement = fixture.nativeElement;
    expect(element.querySelector('[role="alert"]')?.textContent).toContain(HOME_TEXT.states.failed);
    [...element.querySelectorAll('button')]
      .find(button => button.textContent?.includes(HOME_TEXT.states.retry))
      ?.click();
    TestBed.tick();
    http.expectOne(req => req.url === CatalogEndpoint.PopularHotels).flush({ items: [] });
    await fixture.whenStable();
    expect(element.textContent).toContain(HOME_TEXT.states.empty);
  });
});
