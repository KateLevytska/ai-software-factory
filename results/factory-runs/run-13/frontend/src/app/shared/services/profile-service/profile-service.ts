import { Service, Signal, effect, inject, signal } from '@angular/core';
import { HttpClient, HttpErrorResponse, HttpStatusCode, httpResource } from '@angular/common/http';
import { Observable, from, map, switchMap, tap, throwError } from 'rxjs';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { encodePhotoForUpload } from '@core/media/encode-photo-for-upload.util';
import type {
  CodeRequest,
  EmailRequest,
  PasswordChange,
  Profile,
  ProfileUpdate,
} from '@shared/api/generated/api-models';
import { ProfileEndpoint } from '../../models/profile-endpoint.enum';
import type { ProfileChange, ProfileViewModel } from '../../models/profile.model';

/**
 * Reads and changes the signed-in person's own profile (`/me`, UC-12) through the API by its paths
 * only (FE-DATA-01 … FE-DATA-05). It keeps the last profile a write answered, so the header shows a
 * new name at once (FE-DATA-05 «after a write, show the answer»).
 */
@Service()
export class ProfileService {
  private readonly http = inject(HttpClient);
  private readonly latest = signal<ProfileViewModel | null>(null);

  /** The profile the last write answered; none before one or once forgotten. The header reads it before its own read. */
  readonly saved: Signal<ProfileViewModel | null> = this.latest.asReadonly();

  /**
   * Forgets the answer of the last write once the person signs out or `read` — the profile the header
   * read — gives a profile again: what a save answered belongs to its session. Call it from a
   * constructor (it registers an effect).
   */
  dropSavedOnChange(signedIn: Signal<boolean>, read: Signal<ProfileViewModel | null>): void {
    effect(() => {
      if (!signedIn() || read() !== null) this.latest.set(null);
    });
  }

  /** The profile; stays idle while nobody is signed in and reads again when `signedIn` turns true (FE-STATE-04). */
  createProfileResource(signedIn: Signal<boolean>) {
    return httpResource<ProfileViewModel>(() => (signedIn() ? ProfileEndpoint.Own : undefined), {
      parse: raw => toProfileViewModel(raw as Profile),
    });
  }

  /** Saves the first name, the last name and the phone together (`PUT /me`, AC-2). */
  update(change: ProfileChange): Observable<ProfileViewModel> {
    const body: ProfileUpdate = {
      firstName: change.firstName.trim(),
      lastName: change.lastName.trim(),
      phone: change.phone === '' ? null : change.phone,
    };
    return this.http.put<Profile>(ProfileEndpoint.Own, body).pipe(this.keepAnswer());
  }

  /**
   * Compresses the chosen photo (DEF-IMG-01) and replaces the former one with it (`PUT /me/photo`, AC-3).
   * A photo that stays above the server's limit is refused here as the server would (413).
   */
  replacePhoto(file: File): Observable<ProfileViewModel> {
    return from(encodePhotoForUpload(file, PRODUCT_CONFIG.photos)).pipe(
      switchMap(blob =>
        blob.size > PRODUCT_CONFIG.photos.maxUploadBytes
          ? throwError(() => new HttpErrorResponse({ status: HttpStatusCode.PayloadTooLarge }))
          : this.http.put<Profile>(ProfileEndpoint.Photo, blob, {
              headers: { 'Content-Type': blob.type },
            })
      ),
      this.keepAnswer()
    );
  }

  /** Changes the password with the current one (`PUT /me/password`, AC-4); the answer has no body. */
  changePassword(change: PasswordChange): Observable<void> {
    return this.http.put<void>(ProfileEndpoint.Password, change);
  }

  /** Sends a code to the new e-mail (`POST /me/email-change`, UC-12); a repeated request replaces the earlier code; the answer has no body. */
  sendEmailChangeCode(email: string): Observable<void> {
    const body: EmailRequest = { email };
    return this.http.post<void>(ProfileEndpoint.EmailChange, body);
  }

  /** Changes the e-mail with the code (`POST /me/email-change/confirm`, AC-1); the answer is the profile with the new e-mail, kept for the header. */
  confirmEmailChange(code: string): Observable<ProfileViewModel> {
    const body: CodeRequest = { code };
    return this.http
      .post<Profile>(ProfileEndpoint.EmailChangeConfirm, body)
      .pipe(this.keepAnswer());
  }

  private keepAnswer() {
    return (answer: Observable<Profile>): Observable<ProfileViewModel> =>
      answer.pipe(
        map(toProfileViewModel),
        tap(profile => this.latest.set(profile))
      );
  }
}

function toProfileViewModel(dto: Profile): ProfileViewModel {
  return {
    id: dto.id,
    role: dto.role,
    firstName: dto.firstName,
    lastName: dto.lastName,
    email: dto.email,
    emailConfirmed: dto.emailConfirmed,
    phone: dto.phone,
    photo: dto.photo ?? null,
  };
}
