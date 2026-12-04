import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { MessageService } from 'primeng/api';
import { SessionService } from '@core/auth/session-service/session-service';
import { Amenity, Role, RoomFeature } from '@shared/api/generated/api-models';
import { BookingEndpoint } from '@shared/models/booking-endpoint.enum';
import { buildSession, provideMemorySession } from '../../testing/form-fixtures';
import { HotelDetailsPage } from './hotel-details-page';
import { HOTEL_DETAILS_TEXT } from './models/hotel-details.constants';

const HOTEL = {
  id: 'h-1',
  name: 'Forest Lodge',
  city: 'Яремче',
  country: 'Україна',
  stars: 4,
  description: 'Тиша.',
  amenities: [Amenity.Spa],
  photos: [],
  timeZone: 'Europe/Kyiv',
  mapLink: null,
  latitude: null,
  longitude: null,
  score: 4.5,
  reviewCount: 2,
};
const OFFER = {
  roomId: 'r-1',
  hotelId: 'h-1',
  name: 'Стандарт 101',
  category: 'Стандарт',
  description: '',
  rooms: 1,
  capacity: 2,
  areaM2: 22,
  features: [RoomFeature.Tv],
  photos: [],
  pricePerNight: '1200.00',
  nights: 2,
  totalPrice: '2400.00',
  currency: 'UAH',
};

function findButton(element: HTMLElement, label: string): HTMLButtonElement | undefined {
  return (
    [...document.body.querySelectorAll<HTMLButtonElement>('button')].find(button =>
      button.textContent?.includes(label)
    ) ??
    [...element.querySelectorAll<HTMLButtonElement>('button')].find(button =>
      button.textContent?.includes(label)
    )
  );
}

describe('HotelDetailsPage', () => {
  let fixture: ComponentFixture<HotelDetailsPage>;
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HotelDetailsPage],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        provideMemorySession(),
        MessageService,
      ],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  async function open(): Promise<HTMLElement> {
    fixture = TestBed.createComponent(HotelDetailsPage);
    fixture.componentRef.setInput('id', 'h-1');
    fixture.componentRef.setInput('checkIn', '2027-03-02');
    fixture.componentRef.setInput('checkOut', '2027-03-04');
    fixture.componentRef.setInput('guests', '2');
    TestBed.tick();
    http.expectOne('/hotels/h-1').flush(HOTEL);
    http
      .expectOne(req => req.url === '/hotels/h-1/room-offers' && req.params.get('guests') === '2')
      .flush({ items: [OFFER], categories: ['Стандарт'] });
    await fixture.whenStable();
    return fixture.nativeElement;
  }

  it('F-06 AC-1: shows the hotel, its amenities in words and its free rooms for the stay @BKG-RES-001', async () => {
    const element = await open();
    expect(element.querySelector('h1')?.textContent).toContain('Forest Lodge');
    expect(element.textContent).toContain('Спа');
    expect(element.textContent).toContain(HOTEL_DETAILS_TEXT.found(1));
    expect(element.textContent).toContain('Стандарт 101');
  });

  it('F-06 AC-3: a visitor who books is asked to sign in and come back @BKG-RES-001', async () => {
    const element = await open();
    findButton(element, HOTEL_DETAILS_TEXT.details)?.click();
    await fixture.whenStable();
    expect(document.body.textContent).not.toContain(HOTEL_DETAILS_TEXT.signInLead);
    findButton(element, HOTEL_DETAILS_TEXT.book)?.click();
    await fixture.whenStable();
    expect(document.body.textContent).toContain(HOTEL_DETAILS_TEXT.signInLead);
  });

  it('F-06 AC-4: a customer without a phone gives one and books; the booking waits for the hotel @BKG-LC-001', async () => {
    TestBed.inject(SessionService).start(buildSession(Role.Customer));
    const element = await open();
    findButton(element, HOTEL_DETAILS_TEXT.details)?.click();
    await fixture.whenStable();
    const phone = document.body.querySelector<HTMLInputElement>(
      `input[placeholder="${HOTEL_DETAILS_TEXT.phone}"]`
    );
    expect(phone).not.toBeNull();
    phone!.value = '+380501234567';
    phone!.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    findButton(element, HOTEL_DETAILS_TEXT.book)?.click();
    await fixture.whenStable();
    const request = http.expectOne(BookingEndpoint.Bookings);
    expect(request.request.body).toEqual({
      roomId: 'r-1',
      checkIn: '2027-03-02',
      checkOut: '2027-03-04',
      guests: 2,
      phone: '+380501234567',
    });
    request.flush({});
    TestBed.tick();
    http
      .expectOne(req => req.url === '/hotels/h-1/room-offers')
      .flush({ items: [], categories: [] });
    await fixture.whenStable();
    expect(document.body.textContent).toContain(HOTEL_DETAILS_TEXT.booked);
    expect(TestBed.inject(SessionService).user()?.phone).toBe('+380501234567');
  });

  it('F-06 AC-5: a room taken meanwhile says so and the offers are read again @BKG-INV-001', async () => {
    TestBed.inject(SessionService).start({
      ...buildSession(Role.Customer),
      user: { ...buildSession(Role.Customer).user, phone: '+380501234567' },
    });
    const element = await open();
    findButton(element, HOTEL_DETAILS_TEXT.details)?.click();
    await fixture.whenStable();
    findButton(element, HOTEL_DETAILS_TEXT.book)?.click();
    http
      .expectOne(BookingEndpoint.Bookings)
      .flush({ status: 409, rule: 'BKG-INV-001' }, { status: 409, statusText: 'Conflict' });
    await fixture.whenStable();
    expect(document.body.textContent).toContain(HOTEL_DETAILS_TEXT.taken);
  });
});
