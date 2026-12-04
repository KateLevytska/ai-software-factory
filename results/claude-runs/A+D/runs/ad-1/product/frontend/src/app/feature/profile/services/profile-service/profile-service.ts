import { Service, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, from, switchMap } from 'rxjs';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { encodePhotoForUpload } from '@core/media/encode-photo-for-upload.util';
import { Me, PasswordChangeInput, ProfileInput } from '@shared/api/generated/api-models';
import { ProfileEndpoint } from '../../models/profile-endpoint.enum';

/** The own profile (DEF-ACC-05, DEF-ACC-09, DEF-ACC-11, DEF-ACC-12). */
@Service()
export class ProfileService {
  private readonly http = inject(HttpClient);

  update(input: ProfileInput): Observable<Me> {
    return this.http.put<Me>(ProfileEndpoint.Me, input);
  }

  /** The photo compressed in the browser first (DEF-IMG-01), then sent as its own bytes. */
  changePhoto(file: File): Observable<Me> {
    return from(encodePhotoForUpload(file, PRODUCT_CONFIG.photos)).pipe(
      switchMap(photo =>
        this.http.put<Me>(ProfileEndpoint.Photo, photo, {
          headers: { 'content-type': photo.type || file.type },
        })
      )
    );
  }

  changePassword(input: PasswordChangeInput): Observable<void> {
    return this.http.post<void>(ProfileEndpoint.Password, input);
  }

  startEmailChange(email: string): Observable<void> {
    return this.http.post<void>(ProfileEndpoint.EmailChange, { email });
  }

  confirmEmailChange(code: string): Observable<Me> {
    return this.http.post<Me>(ProfileEndpoint.EmailChangeConfirm, { code });
  }
}
