import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ProfileEndpoint } from '../../models/profile-endpoint.enum';
import { ProfileService } from './profile-service';
import { replacePhotoEncoding, waitForRequest } from '../../../../testing/photo-fixtures';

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
    vi.restoreAllMocks();
  });

  it('F-07 AC-5: saves the name and the phone, the password and the e-mail change @DEF-ACC-12', () => {
    service.update({ firstName: 'О', lastName: 'К', phone: null }).subscribe();
    expect(http.expectOne(ProfileEndpoint.Me).request.method).toBe('PUT');
    service
      .changePassword({ currentPassword: 'a', password: 'b', confirmPassword: 'b' })
      .subscribe();
    http.expectOne(ProfileEndpoint.Password).flush(null);
    service.startEmailChange('new@mail.ua').subscribe();
    expect(http.expectOne(ProfileEndpoint.EmailChange).request.body).toEqual({
      email: 'new@mail.ua',
    });
    service.confirmEmailChange('123456').subscribe();
    http.expectOne(ProfileEndpoint.EmailChangeConfirm).flush({});
  });

  it('F-07 AC-6: sends the photo compressed in the browser as its own bytes @DEF-IMG-01', async () => {
    const compressed = new Blob(['webp'], { type: 'image/webp' });
    replacePhotoEncoding(compressed);
    service.changePhoto(new File(['raw photo'], 'me.jpg', { type: 'image/jpeg' })).subscribe();
    const request = await waitForRequest(http, ProfileEndpoint.Photo);
    expect(request.request.body).toBe(compressed);
    expect(request.request.headers.get('content-type')).toBe('image/webp');
    request.flush({});
    vi.unstubAllGlobals();
  });
});
