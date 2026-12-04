import { Service, inject } from '@angular/core';
import {
  HttpClient,
  HttpErrorResponse,
  HttpEvent,
  HttpEventType,
  HttpStatusCode,
} from '@angular/common/http';
import { Observable, concatMap, forkJoin, from, map, of, switchMap } from 'rxjs';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { buildApiPath } from '@core/http/build-api-path.util';
import { encodePhotoForUpload } from '@core/media/encode-photo-for-upload.util';
import { type Photo, PhotoSize } from '@shared/api/generated/api-models';
import { AdminPhotosEndpoint } from '../../models/admin-photos-endpoint.enum';
import type { PhotoUploadEvent } from '../../models/photo-upload-event.model';
import { findPhotoType } from '../../utils/find-photo-type.util';

const PERCENT = 100;
const WIDTHS = PRODUCT_CONFIG.photos.srcsetWidths;

/**
 * Sends an admin's photo to the API (DEF-IMG-01, AC-2): the browser judges the type by the file's
 * content, makes each width of `photos.srcsetWidths` itself, WebP under the limit, uploads the large
 * one — whose progress it reports — and then the smaller ones to the same photo with `PUT`, as the
 * contract says (a `POST` there is a 404 and the queue shows the photo as failed). A file of another
 * type or one the browser cannot read is refused here as the server would (422), and a photo that
 * stays above `photos.maxUploadBytes` after compression too (413).
 */
@Service()
export class PhotoUploadService {
  private readonly http = inject(HttpClient);

  /** The progress of the upload, then the stored photo; it fails with the server's error, or a 422 or a 413 of its own. */
  upload(file: File): Observable<PhotoUploadEvent> {
    return from(this.prepare(file)).pipe(switchMap(widths => this.send(widths)));
  }

  /** The widths to send, or the refusal the server would give: another type or an unreadable picture (422), too large (413). */
  private async prepare(file: File): Promise<Record<PhotoSize, Blob>> {
    const type = await findPhotoType(file);
    if (!PRODUCT_CONFIG.photos.formats.some(format => format === type)) {
      throw new HttpErrorResponse({ status: HttpStatusCode.UnprocessableEntity });
    }
    const widths = await this.encodeWidths(file);
    if (widths.large.size > PRODUCT_CONFIG.photos.maxUploadBytes) {
      throw new HttpErrorResponse({ status: HttpStatusCode.PayloadTooLarge });
    }
    return widths;
  }

  /** Every width of the picture; a picture the browser cannot read (a damaged file) is a 422, as the server would say. */
  private async encodeWidths(file: File): Promise<Record<PhotoSize, Blob>> {
    const encode = (side: number) =>
      encodePhotoForUpload(file, { ...PRODUCT_CONFIG.photos, maxSidePx: side });
    try {
      const [small, medium, large] = await Promise.all([
        encode(WIDTHS.small),
        encode(WIDTHS.medium),
        encode(WIDTHS.large),
      ]);
      return { [PhotoSize.Small]: small, [PhotoSize.Medium]: medium, [PhotoSize.Large]: large };
    } catch {
      throw new HttpErrorResponse({ status: HttpStatusCode.UnprocessableEntity });
    }
  }

  private send(widths: Record<PhotoSize, Blob>): Observable<PhotoUploadEvent> {
    const stored = this.http.post<Photo>(AdminPhotosEndpoint.Upload, widths.large, {
      headers: { 'Content-Type': widths.large.type },
      observe: 'events',
      reportUploadProgress: true,
    });
    return stored.pipe(concatMap(event => this.onEvent(event, widths)));
  }

  private onEvent(
    event: HttpEvent<Photo>,
    widths: Record<PhotoSize, Blob>
  ): Observable<PhotoUploadEvent> {
    if (event.type === HttpEventType.UploadProgress) {
      const share = event.total ? Math.round((event.loaded / event.total) * PERCENT) : 0;
      return of({ progress: share, photo: null });
    }
    if (event.type !== HttpEventType.Response || event.body === null) return of();
    const photo = event.body;
    const renditions = [PhotoSize.Small, PhotoSize.Medium].map(size =>
      this.http.put<void>(
        buildApiPath(AdminPhotosEndpoint.Rendition, { photoId: photo.id, size }),
        widths[size],
        { headers: { 'Content-Type': widths[size].type } }
      )
    );
    return forkJoin(renditions).pipe(map((): PhotoUploadEvent => ({ progress: PERCENT, photo })));
  }
}
