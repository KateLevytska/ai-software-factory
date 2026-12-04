import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { Component, LOCALE_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Router, provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { unsavedChangesGuard } from '@core/routing/unsaved-changes.guard';
import { RoomCategory, type AdminRoom } from '@shared/api/generated/api-models';
import { COMMON_TEXT } from '@shared/models/common-text.constants';
import { ToastService } from '@shared/services/toast-service/toast-service';
import { setFakeBrowserApis } from '@shared/testing/set-fake-browser-apis';
import { AdminRoomFormPage } from './admin-room-form-page';
import { ADMIN_ROOM_FORM_TEXT } from './models/admin-room-form.constants';
import { ROOM_FORM_TEXT } from './models/room-form.constants';

const buildPhoto = (id: string) => ({
  id,
  small: `/p/${id}/s`,
  medium: `/p/${id}/m`,
  large: `/p/${id}/l`,
});
const ROOM: AdminRoom = {
  id: 'r-1',
  hotelId: 'h-1',
  name: 'Стандарт 101',
  category: RoomCategory.Double,
  roomsCount: 1,
  capacity: 2,
  area: 25,
  features: ['wifi', 'balcony'],
  description: 'Світлий номер із балконом.',
  pricePerNight: { amount: 2200, currency: PRODUCT_CONFIG.identity.currency },
  photos: [buildPhoto('p-1'), buildPhoto('p-2')],
};

@Component({ template: '' })
class RoomsListStub {}

class FakeToast {
  readonly successes: { summary: string; detail?: string }[] = [];
  showSuccess(summary: string, options: { detail?: string } = {}): void {
    this.successes.push({ summary, ...options });
  }
  showError(): void {
    // no error toast is expected on this page
  }
}

describe('AdminRoomFormPage', () => {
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
  const typeInto = async (name: string, value: string): Promise<void> => {
    const input = findInput(name)!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
    input.dispatchEvent(new Event('blur'));
    await waitUntilSettled();
  };
  const readDialog = (): HTMLElement | null => document.body.querySelector('[role="dialog"]');
  const flushProblem = (url: string, field: string): void =>
    http.expectOne(url).flush(
      { type: 'x', title: 'x', status: 422, detail: 'x', errors: [{ field, message: 'bad' }] },
      {
        status: 422,
        statusText: 'Unprocessable',
        headers: { 'Content-Type': 'application/problem+json' },
      }
    );

  /** Opens the form at an address and answers what it reads: the room (an existing one) and the hotel's name. */
  async function open(url: string, room?: AdminRoom | { status: number }, hotel = 'Forest Lodge') {
    harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(url, AdminRoomFormPage);
    TestBed.tick();
    element = harness.routeNativeElement as HTMLElement;
    if (room) {
      const request = http.expectOne('/admin/rooms/r-1');
      if ('status' in room) request.flush({}, { status: room.status, statusText: 'x' });
      else request.flush(room);
      await waitUntilSettled();
    }
    const hotelRequest = http.match('/admin/hotels/h-1');
    if (hotel === '') hotelRequest[0]?.flush({}, { status: 404, statusText: 'x' });
    else hotelRequest[0]?.flush({ id: 'h-1', name: hotel });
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
              path: 'admin/hotels/:hotelId/rooms/new',
              component: AdminRoomFormPage,
              canDeactivate: [unsavedChangesGuard],
            },
            {
              path: 'admin/rooms/:roomId',
              component: AdminRoomFormPage,
              canDeactivate: [unsavedChangesGuard],
            },
            { path: 'admin/hotels/:hotelId/rooms', component: RoomsListStub },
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
  });

  it('F-35 AC-2: a new room opens empty under its hotel’s name and «Зберегти» is off', async () => {
    await open('/admin/hotels/h-1/rooms/new');

    expect(element.querySelector('h1')?.textContent?.trim()).toBe(ADMIN_ROOM_FORM_TEXT.newTitle);
    expect(element.querySelector('header span')?.textContent?.trim()).toBe('Forest Lodge');
    expect(findInput(ROOM_FORM_TEXT.name)?.value).toBe('');
    expect(findInput(ROOM_FORM_TEXT.price)?.value).toBe('');
    expect(findButton(ROOM_FORM_TEXT.save)?.disabled).toBe(true);
  });

  it('F-35 AC-2 @BKG-RES-003: a room’s form opens with its values, numbers with their units, and its photos, the first the cover', async () => {
    await open('/admin/rooms/r-1', ROOM);

    expect(element.querySelector('h1')?.textContent?.trim()).toBe(ADMIN_ROOM_FORM_TEXT.editTitle);
    expect(element.querySelector('header span')?.textContent?.replace(/\s/g, ' ')).toContain(
      'Стандарт 101 · Forest Lodge'
    );
    expect(findInput(ROOM_FORM_TEXT.name)?.value).toBe('Стандарт 101');
    expect(findInput(ROOM_FORM_TEXT.capacity)?.value.replace(/\s/g, ' ')).toBe('2 гості');
    expect(findInput(ROOM_FORM_TEXT.price)?.value.replace(/\s/g, ' ')).toBe('2 200 ₴ за ніч');
    expect(element.textContent).toContain('Двомісний');
    const photos = [...element.querySelectorAll('ht-photos-queue li')];
    expect(photos).toHaveLength(2);
    expect(photos[0]?.textContent).toContain('Головне');
    expect(findButton(ROOM_FORM_TEXT.save)?.disabled).toBe(false);
  });

  it('F-35 AC-3 @BKG-RES-003: one save sends the fields and the photos in their new order together, then says so and leaves for the hotel’s rooms', async () => {
    await open('/admin/rooms/r-1', ROOM);
    findButton('Вище: Фото 2')!.click();
    await typeInto(ROOM_FORM_TEXT.name, 'Стандарт 102');

    findButton(ROOM_FORM_TEXT.save)!.click();
    await waitUntilSettled();
    const save = http.expectOne('/admin/rooms/r-1');
    expect(save.request.method).toBe('PUT');
    expect(save.request.body).toMatchObject({
      name: 'Стандарт 102',
      category: 'DOUBLE',
      capacity: 2,
      pricePerNight: 2200,
      features: ['wifi', 'balcony'],
      photoIds: ['p-2', 'p-1'],
    });
    save.flush({ ...ROOM, name: 'Стандарт 102' });
    await waitUntilSettled();

    expect(toast.successes).toEqual([
      {
        summary: ADMIN_ROOM_FORM_TEXT.savedTitle,
        detail: ADMIN_ROOM_FORM_TEXT.saved('Стандарт 102', 'Forest Lodge'),
      },
    ]);
    expect(TestBed.inject(Router).url).toBe('/admin/hotels/h-1/rooms');
    expect(readDialog()).toBeNull();
  });

  it('F-35 AC-3: a 422 on the price shows in words at that field, not the server’s, and goes once the price changes', async () => {
    await open('/admin/rooms/r-1', ROOM);
    findButton(ROOM_FORM_TEXT.save)!.click();
    await waitUntilSettled();
    flushProblem('/admin/rooms/r-1', 'pricePerNight');
    await waitUntilSettled();

    expect(element.textContent).toContain(ROOM_FORM_TEXT.refused.pricePerNight);
    expect(element.textContent).not.toContain('bad');
    expect(findButton(ROOM_FORM_TEXT.save)?.disabled).toBe(true);
    await typeInto(ROOM_FORM_TEXT.price, '2300');

    expect(element.textContent).not.toContain(ROOM_FORM_TEXT.refused.pricePerNight);
    expect(findButton(ROOM_FORM_TEXT.save)?.disabled).toBe(false);
  });

  it('F-35 AC-3: a missing field shows its error once it is left and keeps «Зберегти» off', async () => {
    await open('/admin/rooms/r-1', ROOM);
    await typeInto(ROOM_FORM_TEXT.name, '');

    expect(element.textContent).toContain(ROOM_FORM_TEXT.nameRequired);
    expect(findButton(ROOM_FORM_TEXT.save)?.disabled).toBe(true);
  });

  it('F-35 AC-3: leaving with a change asks first; «Залишитись» keeps the values and «Вийти» leaves', async () => {
    await open('/admin/rooms/r-1', ROOM);
    await typeInto(ROOM_FORM_TEXT.name, 'Changed');
    const router = TestBed.inject(Router);

    const staying = router.navigateByUrl('/admin/hotels/h-1/rooms');
    await waitUntilSettled();
    expect(readDialog()?.textContent).toContain(ADMIN_ROOM_FORM_TEXT.leaveTitle);
    [...readDialog()!.querySelectorAll('button')]
      .find(button => button.textContent?.trim() === ADMIN_ROOM_FORM_TEXT.leaveStay)!
      .click();
    expect(await staying).toBe(false);
    await waitUntilSettled();
    expect(router.url).toBe('/admin/rooms/r-1');
    expect(findInput(ROOM_FORM_TEXT.name)?.value).toBe('Changed');

    const leaving = router.navigateByUrl('/admin/hotels/h-1/rooms');
    await waitUntilSettled();
    [...readDialog()!.querySelectorAll('button')]
      .find(button => button.textContent?.trim() === ADMIN_ROOM_FORM_TEXT.leaveConfirm)!
      .click();
    expect(await leaving).toBe(true);
  });

  it('F-35 AC-3: leaving an untouched form asks nothing', async () => {
    await open('/admin/rooms/r-1', ROOM);

    expect(await TestBed.inject(Router).navigateByUrl('/admin/hotels/h-1/rooms')).toBe(true);
    expect(readDialog()).toBeNull();
  });

  it('F-35 AC-1: a room that is not there says so, with the way back', async () => {
    await open('/admin/rooms/r-1', { status: 404 });

    expect(element.textContent).toContain(ADMIN_ROOM_FORM_TEXT.notFoundTitle);
    expect(element.querySelector('form')).toBeNull();
    const back = [...element.querySelectorAll('a')].find(
      link => link.textContent?.trim() === COMMON_TEXT.toList
    );
    expect(back?.getAttribute('href')).toBe('/admin/hotels');
  });

  it('F-35 AC-1: a new room of a hotel that is not there says so instead of a form', async () => {
    await open('/admin/hotels/h-1/rooms/new', undefined, '');

    expect(element.textContent).toContain(ADMIN_ROOM_FORM_TEXT.hotelNotFoundTitle);
    expect(element.textContent).toContain(ADMIN_ROOM_FORM_TEXT.hotelNotFoundHint);
    expect(element.querySelector('form')).toBeNull();
    const back = [...element.querySelectorAll('a')].find(
      link => link.textContent?.trim() === COMMON_TEXT.toList
    );
    expect(back?.getAttribute('href')).toBe('/admin/hotels');
  });

  it('F-35 AC-1: a failed read shows its own state and the retry reads again', async () => {
    await open('/admin/rooms/r-1', { status: 500 });
    expect(element.textContent).toContain(ADMIN_ROOM_FORM_TEXT.loadFailedTitle);

    findButton(COMMON_TEXT.retry)!.click();
    await waitUntilSettled();
    http.expectOne('/admin/rooms/r-1').flush(ROOM);
    await waitUntilSettled();
    http.match('/admin/hotels/h-1')[0]?.flush({ id: 'h-1', name: 'Forest Lodge' });
    await waitUntilSettled();

    expect(findInput(ROOM_FORM_TEXT.name)?.value).toBe('Стандарт 101');
  });
});
