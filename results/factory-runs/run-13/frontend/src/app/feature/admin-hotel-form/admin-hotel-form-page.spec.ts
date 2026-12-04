import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { Component, LOCALE_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Router, provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { unsavedChangesGuard } from '@core/routing/unsaved-changes.guard';
import { Amenity, type AdminHotel } from '@shared/api/generated/api-models';
import { AdminHotelsEndpoint } from '@shared/models/admin-hotels-endpoint.enum';
import { AdminPhotosEndpoint } from '@shared/models/admin-photos-endpoint.enum';
import { ToastService } from '@shared/services/toast-service/toast-service';
import { installPhotoEncoder } from '@shared/testing/install-photo-encoder';
import { setFakeBrowserApis } from '@shared/testing/set-fake-browser-apis';
import { AdminHotelFormPage } from './admin-hotel-form-page';
import { ADMIN_HOTEL_FORM_TEXT } from './models/admin-hotel-form.constants';
import { HOTEL_FORM_TEXT } from './models/hotel-form.constants';

const buildPhoto = (id: string) => ({
  id,
  small: `/p/${id}/s`,
  medium: `/p/${id}/m`,
  large: `/p/${id}/l`,
});
const HOTEL: AdminHotel = {
  id: 'h-1',
  name: 'Forest Lodge',
  city: 'Яремче',
  country: 'Україна',
  stars: 4,
  description: 'Затишний готель у Карпатах.',
  amenities: [Amenity.Wifi],
  timeZone: 'Europe/Kyiv',
  checkInTime: '15:00',
  mapLink: 'https://maps.app.goo.gl/Xy12AbCd',
  location: { latitude: 48.4, longitude: 24.5 },
  receptionists: [],
  photos: [buildPhoto('p-1'), buildPhoto('p-2')],
};
const RECEPTIONISTS = { items: [], total: 0, page: 0, size: 100 };

@Component({ template: '' })
class HotelsListStub {}

class FakeToast {
  readonly successes: { summary: string; detail?: string }[] = [];
  showSuccess(summary: string, options: { detail?: string } = {}): void {
    this.successes.push({ summary, ...options });
  }
  showError(): void {
    // no error toast is expected on this page
  }
}

describe('AdminHotelFormPage', () => {
  let http: HttpTestingController;
  let harness: RouterTestingHarness;
  let element: HTMLElement;
  let toast: FakeToast;

  const waitUntilSettled = async (): Promise<void> => {
    TestBed.tick();
    await new Promise(resolve => setTimeout(resolve));
    TestBed.tick();
    harness.detectChanges();
  };
  const findInput = (name: string): HTMLInputElement | null =>
    element.querySelector(`input[aria-label="${name}"]`);
  const findButton = (name: string): HTMLButtonElement | undefined =>
    [...element.querySelectorAll('button')].find(
      button => (button.getAttribute('aria-label') ?? button.textContent?.trim()) === name
    );
  const type = async (name: string, value: string): Promise<void> => {
    const input = findInput(name)!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
    input.dispatchEvent(new Event('blur'));
    await waitUntilSettled();
  };
  const readDialog = (): HTMLElement | null => document.body.querySelector('[role="dialog"]');

  /** Opens the form at an address and answers what it reads. */
  async function open(
    url: string,
    hotel?: AdminHotel | { status: number },
    receptionists: typeof RECEPTIONISTS | { status: number } = RECEPTIONISTS
  ) {
    harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(url, AdminHotelFormPage);
    TestBed.tick();
    element = harness.routeNativeElement as HTMLElement;
    const listRequest = http.expectOne(
      request => request.url === AdminHotelsEndpoint.Receptionists
    );
    if ('status' in receptionists)
      listRequest.flush({}, { status: receptionists.status, statusText: 'x' });
    else listRequest.flush(receptionists);
    if (hotel) {
      const request = http.expectOne('/admin/hotels/h-1');
      if ('status' in hotel) request.flush({}, { status: hotel.status, statusText: 'x' });
      else request.flush(hotel);
    }
    await waitUntilSettled();
  }

  beforeEach(async () => {
    setFakeBrowserApis();
    toast = new FakeToast();
    await TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: LOCALE_ID, useValue: PRODUCT_CONFIG.identity.locale },
        { provide: ToastService, useValue: toast },
        provideRouter(
          [
            {
              path: 'admin/hotels/new',
              component: AdminHotelFormPage,
              canDeactivate: [unsavedChangesGuard],
            },
            {
              path: 'admin/hotels/:hotelId',
              component: AdminHotelFormPage,
              canDeactivate: [unsavedChangesGuard],
            },
            { path: 'admin/hotels', component: HotelsListStub },
          ],
          withComponentInputBinding()
        ),
      ],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    document.body.querySelectorAll('[role="dialog"]').forEach(node => node.parentElement?.remove());
    http.verify();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('F-34 AC-1: a new hotel opens empty, with the check-in time of the product and «Зберегти» off', async () => {
    await open('/admin/hotels/new');

    expect(element.querySelector('h1')?.textContent?.trim()).toBe(ADMIN_HOTEL_FORM_TEXT.newTitle);
    expect(findInput(HOTEL_FORM_TEXT.name)?.value).toBe('');
    expect(findInput(HOTEL_FORM_TEXT.arrival)?.value).toBe(PRODUCT_CONFIG.domain.stay.checkInTime);
    expect(findButton(HOTEL_FORM_TEXT.save)?.disabled).toBe(true);
    expect(element.textContent).not.toContain('Europe/Kyiv');
  });

  it('F-34 AC-1 @BKG-RES-003: a hotel’s form opens with its values and its photos, the first the cover', async () => {
    await open('/admin/hotels/h-1', HOTEL);

    expect(element.querySelector('h1')?.textContent?.trim()).toBe(ADMIN_HOTEL_FORM_TEXT.editTitle);
    expect(findInput(HOTEL_FORM_TEXT.name)?.value).toBe('Forest Lodge');
    expect(findInput(HOTEL_FORM_TEXT.arrival)?.value).toBe('15:00');
    expect(findInput(HOTEL_FORM_TEXT.mapLink)?.value).toBe(HOTEL.mapLink);
    expect(element.textContent).toContain('Europe/Kyiv');
    const photos = [...element.querySelectorAll('ht-photos-queue li')];
    expect(photos).toHaveLength(2);
    expect(photos[0]?.textContent).toContain('Головне');
    expect(findButton(HOTEL_FORM_TEXT.save)?.disabled).toBe(false);
  });

  it('F-34 AC-3 @BKG-RES-003: one save sends the fields and the photos in their new order together, then says so and leaves for the list', async () => {
    await open('/admin/hotels/h-1', HOTEL);
    findButton('Вище: Фото 2')!.click();
    await type(HOTEL_FORM_TEXT.name, 'Forest Lodge & Spa');

    findButton(HOTEL_FORM_TEXT.save)!.click();
    await waitUntilSettled();
    const save = http.expectOne('/admin/hotels/h-1');
    expect(save.request.method).toBe('PUT');
    expect(save.request.body).toMatchObject({
      name: 'Forest Lodge & Spa',
      stars: 4,
      timeZone: 'Europe/Kyiv',
      checkInTime: '15:00',
      photoIds: ['p-2', 'p-1'],
    });
    save.flush({ ...HOTEL, name: 'Forest Lodge & Spa' });
    await waitUntilSettled();

    expect(toast.successes[0]?.summary).toBe(ADMIN_HOTEL_FORM_TEXT.savedTitle);
    expect(TestBed.inject(Router).url).toBe('/admin/hotels');
    expect(readDialog()).toBeNull();
  });

  it('F-34 AC-2 @BKG-RES-003: photos chosen in the form are uploaded in the order chosen, each width stored, and the one save names them after the stored ones', async () => {
    installPhotoEncoder(1000);
    Object.assign(URL, {
      createObjectURL: (file: File) => `blob:${file.name}`,
      revokeObjectURL: () => undefined,
    });
    await open('/admin/hotels/h-1', HOTEL);
    const jpegStart = new Uint8Array([0xff, 0xd8, 0xff, 0xe0]);
    const field = element.querySelector<HTMLInputElement>('ht-photos-queue input[type="file"]')!;
    // A photo whose name tells nothing and whose type the dialog could not guess: its content says JPEG.
    const chosen = [
      new File([jpegStart], 'lobby.dat'),
      new File([jpegStart], 'pool.jpg', { type: 'image/jpeg' }),
    ];
    Object.defineProperty(field, 'files', { value: chosen, configurable: true });
    field.dispatchEvent(new Event('change'));
    await waitUntilSettled();

    const uploads = await vi.waitFor(() => http.match(AdminPhotosEndpoint.Upload));
    expect(uploads).toHaveLength(2);
    expect(uploads.every(upload => upload.request.method === 'POST')).toBe(true);
    uploads[0].flush(buildPhoto('p-3'));
    uploads[1].flush(buildPhoto('p-4'));
    for (const id of ['p-3', 'p-4']) {
      for (const size of ['small', 'medium']) {
        const rendition = await vi.waitFor(() =>
          http.expectOne(`/admin/photos/${id}/renditions/${size}`)
        );
        expect(rendition.request.method).toBe('PUT');
        rendition.flush(null);
      }
    }
    await waitUntilSettled();
    expect([...element.querySelectorAll('ht-photos-queue li [role="alert"]')]).toHaveLength(0);
    expect(element.querySelectorAll('ht-photos-queue li')).toHaveLength(4);

    findButton(HOTEL_FORM_TEXT.save)!.click();
    await waitUntilSettled();
    const save = http.expectOne('/admin/hotels/h-1');
    expect(save.request.body).toMatchObject({ photoIds: ['p-1', 'p-2', 'p-3', 'p-4'] });
    save.flush(HOTEL);
    await waitUntilSettled();
  });

  it('F-34 AC-4 @BKG-RES-003: a 422 on the map link shows in words at that field and goes once the link changes', async () => {
    await open('/admin/hotels/h-1', HOTEL);
    findButton(HOTEL_FORM_TEXT.save)!.click();
    await waitUntilSettled();
    http.expectOne('/admin/hotels/h-1').flush(
      {
        type: 'x',
        title: 'x',
        status: 422,
        detail: 'mapLink must match',
        errors: [{ field: 'mapLink', message: 'must match' }],
      },
      {
        status: 422,
        statusText: 'Unprocessable',
        headers: { 'Content-Type': 'application/problem+json' },
      }
    );
    await waitUntilSettled();

    expect(element.textContent).toContain(HOTEL_FORM_TEXT.refused.mapLink);
    expect(element.textContent).not.toContain('must match');
    expect(findButton(HOTEL_FORM_TEXT.save)?.disabled).toBe(true);
    await type(HOTEL_FORM_TEXT.mapLink, 'https://maps.app.goo.gl/Other');

    expect(element.textContent).not.toContain(HOTEL_FORM_TEXT.refused.mapLink);
    expect(findButton(HOTEL_FORM_TEXT.save)?.disabled).toBe(false);
  });

  it('F-34 AC-5: leaving with a change asks first; «Залишитись» keeps the values and «Вийти» leaves', async () => {
    await open('/admin/hotels/h-1', HOTEL);
    await type(HOTEL_FORM_TEXT.name, 'Changed');
    const router = TestBed.inject(Router);

    const staying = router.navigateByUrl('/admin/hotels');
    await waitUntilSettled();
    expect(readDialog()?.textContent).toContain(ADMIN_HOTEL_FORM_TEXT.leaveTitle);
    [...readDialog()!.querySelectorAll('button')]
      .find(button => button.textContent?.trim() === ADMIN_HOTEL_FORM_TEXT.leaveStay)!
      .click();
    expect(await staying).toBe(false);
    await waitUntilSettled();
    expect(router.url).toBe('/admin/hotels/h-1');
    expect(findInput(HOTEL_FORM_TEXT.name)?.value).toBe('Changed');

    const leaving = router.navigateByUrl('/admin/hotels');
    await waitUntilSettled();
    [...readDialog()!.querySelectorAll('button')]
      .find(button => button.textContent?.trim() === ADMIN_HOTEL_FORM_TEXT.leaveConfirm)!
      .click();
    expect(await leaving).toBe(true);
  });

  it('F-34 AC-5: leaving an untouched form asks nothing', async () => {
    await open('/admin/hotels/h-1', HOTEL);

    expect(await TestBed.inject(Router).navigateByUrl('/admin/hotels')).toBe(true);
    expect(readDialog()).toBeNull();
  });

  it('F-34 AC-1: a hotel that is not there says so, with the way back to the list', async () => {
    await open('/admin/hotels/h-1', { status: 404 });
    expect(element.textContent).toContain(ADMIN_HOTEL_FORM_TEXT.notFoundTitle);
    expect(element.querySelector('form')).toBeNull();
    const back = [...element.querySelectorAll('a')].find(
      link => link.textContent?.trim() === ADMIN_HOTEL_FORM_TEXT.toList
    );
    expect(back?.getAttribute('href')).toBe('/admin/hotels');
  });

  it('F-34 AC-1 @BKG-STAFF-001: when the receptionists cannot be read the form says so, will not save and its retry reads them again', async () => {
    await open('/admin/hotels/h-1', HOTEL, { status: 500 });

    expect(element.textContent).toContain(HOTEL_FORM_TEXT.receptionistsFailed);
    expect(findButton(HOTEL_FORM_TEXT.save)?.disabled).toBe(true);
    findButton(HOTEL_FORM_TEXT.retry)!.click();
    await waitUntilSettled();
    http
      .expectOne(request => request.url === AdminHotelsEndpoint.Receptionists)
      .flush({
        ...RECEPTIONISTS,
        items: [
          { id: 'r-1', firstName: 'Олена', lastName: 'Іваненко', email: 'o@h.ua', hotelIds: [] },
        ],
      });
    await waitUntilSettled();

    expect(element.textContent).not.toContain(HOTEL_FORM_TEXT.receptionistsFailed);
    expect(findButton(HOTEL_FORM_TEXT.save)?.disabled).toBe(false);
  });

  it('F-34 AC-1: the lead of a hotel’s form is its stored name and does not follow what is typed', async () => {
    await open('/admin/hotels/h-1', HOTEL);
    await type(HOTEL_FORM_TEXT.name, '');

    expect(element.querySelector('header span')?.textContent?.trim()).toBe('Forest Lodge');
  });

  it('F-34 AC-1: a failed read shows its own state and the retry reads again', async () => {
    await open('/admin/hotels/h-1', { status: 500 });
    expect(element.textContent).toContain(ADMIN_HOTEL_FORM_TEXT.loadFailedTitle);

    findButton(ADMIN_HOTEL_FORM_TEXT.retry)!.click();
    await waitUntilSettled();
    http.expectOne('/admin/hotels/h-1').flush(HOTEL);
    await waitUntilSettled();

    expect(findInput(HOTEL_FORM_TEXT.name)?.value).toBe('Forest Lodge');
  });
});
