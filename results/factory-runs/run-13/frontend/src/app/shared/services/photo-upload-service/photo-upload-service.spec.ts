import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { HttpEventType, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { type Photo, PhotoSize } from '@shared/api/generated/api-models';
import { AdminPhotosEndpoint } from '../../models/admin-photos-endpoint.enum';
import type { PhotoUploadEvent } from '../../models/photo-upload-event.model';
import { installPhotoEncoder } from '../../testing/install-photo-encoder';
import { PhotoUploadService } from './photo-upload-service';

const PHOTO: Photo = {
  id: 'p-1',
  small: '/photos/p-1/small',
  medium: '/photos/p-1/medium',
  large: '/photos/p-1/large',
};
const JPEG_START = [0xff, 0xd8, 0xff, 0xe0];
const GIF_START = Array.from('GIF89a', letter => letter.charCodeAt(0));
const HTTP_UNPROCESSABLE = 422;

/** A file whose content starts as a JPEG's, whatever its name and its type are. */
const buildJpeg = (name: string, type = 'image/jpeg', extraBytes = 0) =>
  new File([new Uint8Array([...JPEG_START, ...new Array<number>(extraBytes).fill(0)])], name, {
    type,
  });
const FILE = buildJpeg('lobby.jpg');

function readFailure(service: PhotoUploadService, file: File): Promise<{ status: number }> {
  return new Promise(done =>
    service.upload(file).subscribe({ error: (error: { status: number }) => done(error) })
  );
}

describe('PhotoUploadService', () => {
  let service: PhotoUploadService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(PhotoUploadService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('F-34 AC-2: uploads the large width with its progress, then puts the small and the medium ones to the same photo', async () => {
    installPhotoEncoder(1000);
    const events: PhotoUploadEvent[] = [];
    service.upload(FILE).subscribe(event => events.push(event));

    const upload = await vi.waitFor(() => http.expectOne(AdminPhotosEndpoint.Upload));
    expect(upload.request.method).toBe('POST');
    expect(upload.request.reportUploadProgress).toBe(true);
    upload.event({ type: HttpEventType.UploadProgress, loaded: 50, total: 100 });
    upload.flush(PHOTO);

    for (const size of [PhotoSize.Small, PhotoSize.Medium]) {
      const rendition = http.expectOne(`/admin/photos/p-1/renditions/${size}`);
      expect(rendition.request.method).toBe('PUT');
      expect(rendition.request.body).toBeInstanceOf(Blob);
      rendition.flush(null);
    }
    http.expectNone(`/admin/photos/p-1/renditions/${PhotoSize.Large}`);
    expect(events).toEqual([
      { progress: 50, photo: null },
      { progress: 100, photo: PHOTO },
    ]);
  });

  it('F-34 AC-2: the type is the file’s content, so a photo with an unknown name and no type is uploaded', async () => {
    installPhotoEncoder(1000);
    service.upload(buildJpeg('lobby.dat', '')).subscribe();

    const upload = await vi.waitFor(() => http.expectOne(AdminPhotosEndpoint.Upload));
    upload.flush(PHOTO);
    for (const size of [PhotoSize.Small, PhotoSize.Medium]) {
      http.expectOne(`/admin/photos/p-1/renditions/${size}`).flush(null);
    }
  });

  it('F-34 AC-2: a file of another type, even one named like a photo, is refused with 422 and sends nothing', async () => {
    installPhotoEncoder(1000);
    const gifCalledPng = new File([new Uint8Array(GIF_START)], 'lobby.png', { type: 'image/png' });

    const failure = await readFailure(service, gifCalledPng);

    expect(failure.status).toBe(HTTP_UNPROCESSABLE);
    http.expectNone(AdminPhotosEndpoint.Upload);
  });

  it('F-34 AC-2: a picture the browser cannot read is refused with 422 and sends nothing', async () => {
    vi.stubGlobal('createImageBitmap', () => Promise.reject(new Error('cannot decode')));

    const failure = await readFailure(service, FILE);

    expect(failure.status).toBe(HTTP_UNPROCESSABLE);
    http.expectNone(AdminPhotosEndpoint.Upload);
  });

  it('F-34 AC-2: a photo still above photos.maxUploadBytes after compression fails with 413 and sends nothing', async () => {
    const limit = PRODUCT_CONFIG.photos.maxUploadBytes;
    installPhotoEncoder(limit + 1);

    const failure = await readFailure(service, buildJpeg('huge.jpg', 'image/jpeg', limit + 10));

    expect(failure.status).toBe(413);
    http.expectNone(AdminPhotosEndpoint.Upload);
  });
});
