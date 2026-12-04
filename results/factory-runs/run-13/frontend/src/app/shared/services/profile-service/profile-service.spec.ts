import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { ApplicationRef, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { Role, type Profile } from '@shared/api/generated/api-models';
import { ProfileEndpoint } from '../../models/profile-endpoint.enum';
import { installPhotoEncoder } from '../../testing/install-photo-encoder';
import { ProfileService } from './profile-service';

const PROFILE: Profile = {
  id: 'u-1',
  role: Role.Receptionist,
  firstName: 'Андрій',
  lastName: 'Мельник',
  email: 'andrii@hotel.ua',
  emailConfirmed: true,
  phone: '+380501234567',
};

describe('ProfileService', () => {
  let service: ProfileService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(ProfileService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('F-15 AC-2: asks nothing while nobody is signed in, then reads GET /me and maps the profile', async () => {
    const signedIn = signal(false);
    const profile = TestBed.runInInjectionContext(() => service.createProfileResource(signedIn));
    TestBed.tick();
    http.expectNone(() => true);

    signedIn.set(true);
    TestBed.tick(); // starts the request; whenStable() would wait for it forever
    const req = http.expectOne(ProfileEndpoint.Own);
    expect(req.request.method).toBe('GET');
    req.flush(PROFILE);
    await TestBed.inject(ApplicationRef).whenStable();

    expect(profile.value()).toEqual({
      id: 'u-1',
      role: Role.Receptionist,
      firstName: 'Андрій',
      lastName: 'Мельник',
      email: 'andrii@hotel.ua',
      emailConfirmed: true,
      phone: '+380501234567',
      photo: null,
    });
  });

  it('F-15 AC-3: stops reading once the person has signed out', async () => {
    const signedIn = signal(true);
    const profile = TestBed.runInInjectionContext(() => service.createProfileResource(signedIn));
    TestBed.tick();
    http.expectOne(ProfileEndpoint.Own).flush(PROFILE);
    await TestBed.inject(ApplicationRef).whenStable();

    signedIn.set(false);
    TestBed.tick();

    http.expectNone(() => true);
    expect(profile.value()).toBeUndefined();
  });
  it('F-23 AC-2: saves the names and the phone together with PUT /me and keeps the answer for the header', () => {
    let saved: unknown = null;
    service
      .update({ firstName: ' Олена ', lastName: 'Іваненко', phone: '' })
      .subscribe(profile => (saved = profile));
    const req = http.expectOne(ProfileEndpoint.Own);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({ firstName: 'Олена', lastName: 'Іваненко', phone: null });
    req.flush({ ...PROFILE, firstName: 'Олена', lastName: 'Іваненко', phone: null });

    expect(saved).toMatchObject({ firstName: 'Олена', phone: null });
    expect(service.saved()?.firstName).toBe('Олена');
  });

  it('F-23 AC-3: sends the compressed photo as the body of PUT /me/photo and maps the new photo', () => {
    installPhotoEncoder(10);
    let photoId: string | undefined;
    service
      .replacePhoto(new File([new Uint8Array(1000)], 'me.png', { type: 'image/png' }))
      .subscribe(profile => (photoId = profile.photo?.id));
    return vi.waitFor(() => {
      const req = http.expectOne(ProfileEndpoint.Photo);
      expect(req.request.method).toBe('PUT');
      expect((req.request.body as Blob).size).toBe(10);
      expect(req.request.headers.get('Content-Type')).toBe('image/webp');
      req.flush({ ...PROFILE, photo: { id: 'p-9', small: '/s', medium: '/m', large: '/l' } });
      expect(photoId).toBe('p-9');
    });
  });

  it('F-23 AC-3: refuses a photo still above the limit after compression, sending nothing', () => {
    installPhotoEncoder(PRODUCT_CONFIG.photos.maxUploadBytes + 1);
    let status = 0;
    service
      .replacePhoto(
        new File([new Uint8Array(PRODUCT_CONFIG.photos.maxUploadBytes + 100)], 'big.png', {
          type: 'image/png',
        })
      )
      .subscribe({ error: (error: { status: number }) => (status = error.status) });
    return vi.waitFor(() => {
      http.expectNone(ProfileEndpoint.Photo);
      expect(status).toBe(413);
    });
  });

  it('F-24 AC-1: asks for the code with POST /me/email-change, sending the new e-mail @BKG-AUTH-002', () => {
    let done = false;
    service.sendEmailChangeCode('new@hotel.ua').subscribe(() => (done = true));
    const req = http.expectOne(ProfileEndpoint.EmailChange);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ email: 'new@hotel.ua' });
    req.flush(null, { status: 204, statusText: 'No Content' });
    expect(done).toBe(true);
  });

  it('F-24 AC-1: confirms with POST /me/email-change/confirm and keeps the answer with the new e-mail for the header', () => {
    let email = '';
    service.confirmEmailChange('123456').subscribe(profile => (email = profile.email));
    const req = http.expectOne(ProfileEndpoint.EmailChangeConfirm);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ code: '123456' });
    expect(service.saved()).toBeNull();
    req.flush({ ...PROFILE, email: 'new@hotel.ua' });
    expect(email).toBe('new@hotel.ua');
    expect(service.saved()?.email).toBe('new@hotel.ua');
  });

  it('F-23 AC-4: changes the password with PUT /me/password, current and new', () => {
    let done = false;
    service
      .changePassword({ currentPassword: 'Old#Pass1', password: 'New#Pass2' })
      .subscribe(() => (done = true));
    const req = http.expectOne(ProfileEndpoint.Password);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({ currentPassword: 'Old#Pass1', password: 'New#Pass2' });
    req.flush(null);
    expect(done).toBe(true);
  });
});
