import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Router, provideRouter } from '@angular/router';
import { ConfirmationService, MessageService } from 'primeng/api';
import { AdminHotel, AdminRoom, Amenity } from '@shared/api/generated/api-models';
import { DELETE_TEXT } from '@shared/models/delete-texts.constants';
import { ConfirmService } from '@shared/services/confirm-service/confirm-service';
import { submitForm } from '../../testing/form-fixtures';
import { AdminHotelPage } from './admin-hotel-page';
import { ADMIN_HOTEL_TEXT, HOTEL_FORM_TEXT, ROOM_LIST_TEXT } from './models/admin-hotel.constants';

const HOTEL: AdminHotel = {
  id: 'hotel-1',
  name: 'Опера',
  city: 'Львів',
  country: 'Україна',
  stars: 4,
  description: 'Біля театру',
  amenities: [Amenity.Wifi],
  timeZone: 'Europe/Kyiv',
  mapLink: null,
  latitude: null,
  longitude: null,
  checkInTime: '14:00',
  receptionistIds: [],
  photos: [{ key: 'a.webp', url: '/files/a.webp' }],
  roomCount: 1,
};

const ROOM = {
  id: 'room-1',
  name: 'Люкс 1',
  category: 'Люкс',
  rooms: 1,
  capacity: 2,
  size: 30,
  features: [],
  pricePerNight: '2000.00',
  currency: 'UAH',
  photos: [],
} as unknown as AdminRoom;

describe('AdminHotelPage', () => {
  let fixture: ComponentFixture<AdminHotelPage>;
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AdminHotelPage],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        MessageService,
        ConfirmationService,
      ],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  async function open(id?: string): Promise<HTMLElement> {
    fixture = TestBed.createComponent(AdminHotelPage);
    if (id) fixture.componentRef.setInput('id', id);
    TestBed.tick();
    http.expectOne('/admin/staff').flush({ items: [] });
    if (id) {
      http.expectOne(`/admin/hotels/${id}`).flush(HOTEL);
      http.expectOne(`/admin/hotels/${id}/rooms`).flush({ items: [ROOM] });
    }
    await fixture.whenStable();
    return fixture.nativeElement;
  }

  it('F-09 AC-1: a new hotel is saved and its page opens for the rooms @BKG-RES-003', async () => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const element = await open();
    expect(element.querySelector('h1')?.textContent).toContain(ADMIN_HOTEL_TEXT.newTitle);
    expect(element.textContent).toContain(ADMIN_HOTEL_TEXT.roomsAfterSave);
    expect(fixture.componentInstance.hasUnsavedChanges()).toBe(false);
    for (const [label, value] of [
      [HOTEL_FORM_TEXT.name, 'Опера'],
      [HOTEL_FORM_TEXT.city, 'Львів'],
      [HOTEL_FORM_TEXT.country, 'Україна'],
    ]) {
      const field = [...element.querySelectorAll<HTMLInputElement>('input')].find(
        input => input.labels?.[0]?.textContent?.trim() === label
      );
      if (!field) throw new Error(`no field ${label}`);
      field.value = value;
      field.dispatchEvent(new Event('input'));
    }
    await fixture.whenStable();
    expect(fixture.componentInstance.hasUnsavedChanges()).toBe(true);
    submitForm(element);
    await fixture.whenStable();
    const request = http.expectOne('/admin/hotels');
    expect(request.request.body).toMatchObject({ name: 'Опера', mapLink: null, photos: [] });
    request.flush(HOTEL);
    expect(navigate).toHaveBeenCalledWith(['/admin/hotels', 'hotel-1'], { replaceUrl: true });
    expect(fixture.componentInstance.hasUnsavedChanges()).toBe(false);
  });

  it('F-09 AC-2: an unreadable map link is said in the page’s words @BKG-RES-003', async () => {
    const element = await open('hotel-1');
    submitForm(element);
    await fixture.whenStable();
    http
      .expectOne('/admin/hotels/hotel-1')
      .flush(
        { status: 422, errors: [{ field: 'mapLink', message: 'unreadable' }] },
        { status: 422, statusText: 'Unprocessable Entity' }
      );
    await fixture.whenStable();
    expect(element.textContent).toContain(HOTEL_FORM_TEXT.fields['mapLink']);
  });

  it('F-09 AC-3: deleting a room asks first; bookings not over keep it @BKG-RES-003', async () => {
    vi.spyOn(TestBed.inject(ConfirmService), 'ask').mockResolvedValue(true);
    const element = await open('hotel-1');
    expect(element.textContent).toContain('Люкс 1');
    [...element.querySelectorAll('button')]
      .find(button => button.textContent?.trim() === ROOM_LIST_TEXT.remove)
      ?.click();
    await fixture.whenStable();
    http
      .expectOne('/admin/rooms/room-1')
      .flush({ status: 409, rule: 'BKG-RES-003' }, { status: 409, statusText: 'Conflict' });
    await fixture.whenStable();
    expect(element.textContent).toContain(DELETE_TEXT.failures.byRule?.['BKG-RES-003']);
  });
});
