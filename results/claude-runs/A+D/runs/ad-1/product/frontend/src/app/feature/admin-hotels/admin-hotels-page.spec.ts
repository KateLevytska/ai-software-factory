import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { ConfirmationService, MessageService } from 'primeng/api';
import { AdminHotel } from '@shared/api/generated/api-models';
import { DELETE_TEXT } from '@shared/models/delete-texts.constants';
import { ConfirmService } from '@shared/services/confirm-service/confirm-service';
import { AdminHotelsPage } from './admin-hotels-page';
import { ADMIN_HOTELS_TEXT } from './models/admin-hotels.constants';

const HOTEL = {
  id: 'hotel-1',
  name: 'Опера',
  city: 'Львів',
  country: 'Україна',
  stars: 4,
  roomCount: 3,
  photos: [],
} as unknown as AdminHotel;

describe('AdminHotelsPage', () => {
  let fixture: ComponentFixture<AdminHotelsPage>;
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AdminHotelsPage],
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

  async function open(items: AdminHotel[]): Promise<HTMLElement> {
    fixture = TestBed.createComponent(AdminHotelsPage);
    TestBed.tick();
    http.expectOne('/admin/hotels').flush({ items });
    await fixture.whenStable();
    return fixture.nativeElement;
  }

  it('F-09 AC-1: lists the hotels with their place, stars and rooms, each linked to its page', async () => {
    const element = await open([HOTEL]);
    expect(element.textContent).toContain('Львів, Україна');
    expect(element.textContent).toContain(ADMIN_HOTELS_TEXT.rooms(3));
    expect(element.querySelector('a[href="/admin/hotels/hotel-1"]')).not.toBeNull();
    expect(element.querySelector('a[href="/admin/hotels/new"]')).not.toBeNull();
  });

  it('F-09 AC-1: says when there is no hotel yet', async () => {
    const element = await open([]);
    expect(element.textContent).toContain(ADMIN_HOTELS_TEXT.empty);
  });

  it('F-09 AC-3: deletes a hotel after asking, then reads the list again @BKG-RES-003', async () => {
    const ask = vi.spyOn(TestBed.inject(ConfirmService), 'ask').mockResolvedValue(true);
    const element = await open([HOTEL]);
    [...element.querySelectorAll('button')]
      .find(button => button.textContent?.trim() === DELETE_TEXT.accept)
      ?.click();
    await fixture.whenStable();
    expect(ask).toHaveBeenCalledWith(
      expect.objectContaining({ header: DELETE_TEXT.hotelHeader, danger: true })
    );
    http
      .expectOne(req => req.method === 'DELETE' && req.url === '/admin/hotels/hotel-1')
      .flush(null);
    TestBed.tick();
    http.expectOne('/admin/hotels').flush({ items: [] });
    await fixture.whenStable();
  });
});
