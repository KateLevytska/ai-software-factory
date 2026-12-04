import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { StaySearchPage } from './stay-search-page';
import { STAY_SEARCH_TEXT } from './models/stay-search.constants';
import { RoomOfferFilter } from './components/room-offer-filter/room-offer-filter';
import { By } from '@angular/platform-browser';

describe('StaySearchPage', () => {
  let fixture: ComponentFixture<StaySearchPage>;
  let http: HttpTestingController;
  // The page's service asks for the API path; the app's apiBaseUrlInterceptor adds the base URL.
  const offersUrl = '/room-offers';

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [StaySearchPage],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    fixture = TestBed.createComponent(StaySearchPage);
    http = TestBed.inject(HttpTestingController);
    await fixture.whenStable();
  });

  afterEach(() => http.verify());

  const search = async () => {
    const filter = fixture.debugElement.query(By.directive(RoomOfferFilter));
    filter.triggerEventHandler('applied', {
      checkIn: '2026-12-01',
      checkOut: '2026-12-04',
      guests: 2,
    });
    TestBed.tick();
    return http.expectOne(request => request.url === offersUrl);
  };

  it('S-01: shows a hint and sends no request before a stay is chosen', () => {
    http.expectNone(() => true);
    expect(fixture.nativeElement.textContent).toContain(STAY_SEARCH_TEXT.hint);
  });

  it('S-01: lists free rooms with the price for the whole stay', async () => {
    const req = await search();
    expect(req.request.params.get('guests')).toBe('2');
    req.flush([
      { roomId: 'r-1', roomType: 'Double', capacity: 2, pricePerNight: 120, currency: 'EUR' },
    ]);
    await fixture.whenStable();
    const text: string = (fixture.nativeElement as HTMLElement).textContent;
    expect(text).toContain('Double');
    expect(text).toContain('€360.00 for 3 nights');
  });

  it('shows the error state with retry when loading fails', async () => {
    (await search()).flush(null, { status: 500, statusText: 'Server Error' });
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain(STAY_SEARCH_TEXT.loadFailed);
  });
});
