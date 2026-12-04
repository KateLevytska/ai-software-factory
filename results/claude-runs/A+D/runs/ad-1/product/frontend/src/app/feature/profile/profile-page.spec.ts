import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { ConfirmationService, MessageService } from 'primeng/api';
import { SessionService } from '@core/auth/session-service/session-service';
import { BookingTab, Role } from '@shared/api/generated/api-models';
import { CatalogEndpoint } from '@shared/models/catalog-endpoint.enum';
import { ConfirmService } from '@shared/services/confirm-service/confirm-service';
import { BOOKING } from '../../testing/booking-fixture';
import { buildSession, provideMemorySession } from '../../testing/form-fixtures';
import { MY_BOOKINGS_TEXT, PROFILE_TEXT } from './models/profile.constants';
import { ProfileEndpoint } from './models/profile-endpoint.enum';
import { ProfilePage } from './profile-page';

describe('ProfilePage', () => {
  let fixture: ComponentFixture<ProfilePage>;
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ProfilePage],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        provideMemorySession(),
        MessageService,
        ConfirmationService,
      ],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  async function open(role: Role): Promise<HTMLElement> {
    TestBed.inject(SessionService).start(buildSession(role));
    fixture = TestBed.createComponent(ProfilePage);
    TestBed.tick();
    return fixture.nativeElement;
  }

  function answerBookings(): void {
    http
      .expectOne(req => req.url === '/bookings' && req.params.get('tab') === BookingTab.Upcoming)
      .flush({ items: [BOOKING], total: 1, page: 0, size: 10 });
    http.expectOne(CatalogEndpoint.Destinations).flush({ cities: [], hotels: [] });
  }

  it('F-07 AC-5: shows the account with the role and saves the name and phone @DEF-ACC-12', async () => {
    const element = await open(Role.Customer);
    answerBookings();
    await fixture.whenStable();
    expect(element.textContent).toContain('Олена Коваль (Гість)');
    expect(element.textContent).toContain('olena@mail.com');
    element.querySelector('ht-personal-form form')?.dispatchEvent(new Event('submit'));
    await fixture.whenStable();
    const request = http.expectOne(ProfileEndpoint.Me);
    expect(request.request.body).toEqual({ firstName: 'Олена', lastName: 'Коваль', phone: null });
    request.flush({ ...buildSession(Role.Customer).user, firstName: 'Нова' });
    await fixture.whenStable();
    expect(TestBed.inject(SessionService).user()?.firstName).toBe('Нова');
  });

  it('F-07 AC-1: a customer sees their bookings; cancelling asks first and frees the dates @BKG-LC-002', async () => {
    const ask = vi.spyOn(TestBed.inject(ConfirmService), 'ask').mockResolvedValue(true);
    const element = await open(Role.Customer);
    answerBookings();
    await fixture.whenStable();
    expect(element.textContent).toContain('Forest Lodge');
    [...element.querySelectorAll('button')]
      .find(button => button.textContent?.trim() === MY_BOOKINGS_TEXT.cancel)
      ?.click();
    await fixture.whenStable();
    expect(ask).toHaveBeenCalledWith(
      expect.objectContaining({ reject: MY_BOOKINGS_TEXT.back, danger: true })
    );
    http.expectOne('/bookings/b-1/cancel').flush({ ...BOOKING, status: 'CANCELLED' });
    TestBed.tick();
    http
      .expectOne(req => req.url === '/bookings')
      .flush({ items: [], total: 0, page: 0, size: 10 });
    await fixture.whenStable();
    expect(element.textContent).toContain(MY_BOOKINGS_TEXT.empty);
  });

  it('staff see their profile without My bookings', async () => {
    const element = await open(Role.Admin);
    http
      .expectOne(req => req.url === '/bookings')
      .flush({ items: [], total: 0, page: 0, size: 10 });
    http.expectOne(CatalogEndpoint.Destinations).flush({ cities: [], hotels: [] });
    await fixture.whenStable();
    expect(element.textContent).toContain(PROFILE_TEXT.title);
    expect(element.textContent).not.toContain(MY_BOOKINGS_TEXT.title);
  });
});
