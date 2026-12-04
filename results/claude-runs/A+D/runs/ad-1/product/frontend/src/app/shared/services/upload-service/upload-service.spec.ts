import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { UploadEndpoint } from '@shared/models/upload-endpoint.enum';
import { replacePhotoEncoding, waitForRequest } from '../../../testing/photo-fixtures';
import { UploadService } from './upload-service';

describe('UploadService', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
    vi.unstubAllGlobals();
  });

  it('F-09 AC-4: sends the compressed photo as its own bytes and gives back its key @DEF-IMG-01', async () => {
    const compressed = new Blob(['webp'], { type: 'image/webp' });
    replacePhotoEncoding(compressed);
    const uploaded = new Promise(done =>
      TestBed.inject(UploadService)
        .upload(new File(['a raw jpeg photo'], 'room.jpg', { type: 'image/jpeg' }))
        .subscribe(done)
    );
    const request = await waitForRequest(http, UploadEndpoint.Uploads);
    expect(request.request.body).toBe(compressed);
    expect(request.request.headers.get('content-type')).toBe('image/webp');
    request.flush({ key: 'abc.webp', url: '/files/abc.webp' });
    expect(await uploaded).toEqual({ key: 'abc.webp', url: '/files/abc.webp' });
  });
});
