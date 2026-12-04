import { Service, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, from, switchMap } from 'rxjs';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { encodePhotoForUpload } from '@core/media/encode-photo-for-upload.util';
import { Upload } from '@shared/api/generated/api-models';
import { UploadEndpoint } from '@shared/models/upload-endpoint.enum';

/** A photo staged for a later save (DEF-IMG-01): compressed in the browser, sent as its own bytes. */
@Service()
export class UploadService {
  private readonly http = inject(HttpClient);

  upload(file: File): Observable<Upload> {
    return from(encodePhotoForUpload(file, PRODUCT_CONFIG.photos)).pipe(
      switchMap(photo =>
        this.http.post<Upload>(UploadEndpoint.Uploads, photo, {
          headers: { 'content-type': photo.type || file.type },
        })
      )
    );
  }
}
