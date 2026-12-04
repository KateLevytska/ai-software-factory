import { Component, LOCALE_ID, computed, effect, inject, input, signal } from '@angular/core';
import { SessionService } from '@core/auth/session-service/session-service';
import { UserRole } from '@core/auth/user-role.enum';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { describeRequestFailure } from '@core/errors/describe-request-failure.util';
import { RequestState } from '@core/errors/request-state';
import { ButtonVariant } from '@shared/models/button-variant.enum';
import { PHOTO_TEXT } from '@shared/models/photo-text.constants';
import type { PasswordChange } from '@shared/api/generated/api-models';
import { ProfileService } from '@shared/services/profile-service/profile-service';
import { ToastService } from '@shared/services/toast-service/toast-service';
import { AccountRow } from '@shared/ui/account-row/account-row';
import { Avatar } from '@shared/ui/avatar/avatar';
import { Badge } from '@shared/ui/badge/badge';
import { Button } from '@shared/ui/button/button';
import { ErrorState } from '@shared/ui/error-state/error-state';
import { PageHead } from '@shared/ui/page-head/page-head';
import { AccountFrame } from '@shared/ui/account-frame/account-frame';
import { Preloader } from '@shared/ui/preloader/preloader';
import { ProfileCard } from '@shared/ui/profile-card/profile-card';
import { describeFieldRefusals } from '@shared/validators/describe-field-refusals.util';
import { formatFileSize } from '@shared/utils/format-file-size.util';
import { formatPhotoFormats } from '@shared/utils/format-photo-formats.util';
import { EmailChangeCodeForm } from './components/email-change-code-form/email-change-code-form';
import { EmailChangeForm } from './components/email-change-form/email-change-form';
import { PasswordChangeForm } from './components/password-change-form/password-change-form';
import { EmailChangeStep } from './models/email-change-step.enum';
import { EmailChangeState } from './services/email-change-state/email-change-state';
import { ProfileForm } from './components/profile-form/profile-form';
import { PASSWORD_CHANGE_FORM_TEXT } from './models/password-change-form.constants';
import { PASSWORD_REFUSAL_KIND } from './models/password-change-form.model';
import { PhotoRefusal } from './models/photo-refusal.enum';
import { PROFILE_REFUSAL_KIND, type ProfileFormModel } from './models/profile-form.model';
import { PROFILE_TEXT } from './models/profile.constants';
import { MyBookingsPage } from './my-bookings-page';
import { buildProfileView } from './utils/build-profile-view.util';
import { findPhotoRefusal } from './utils/find-photo-refusal.util';
import { isSameProfileForm } from './utils/is-same-profile-form.util';

/**
 * The profile of the signed-in person (UC-12, pattern account-profile): their photo or initials, name
 * with the role, e-mail with its state, the personal data and the password. Owns the reads and
 * writes and what they say of their failure (FE-SPLIT-01); the header shows a new name at once
 * because the service keeps the answer of a write (FE-DATA-05).
 */
@Component({
  selector: 'ht-profile-page',
  imports: [
    AccountFrame,
    AccountRow,
    Avatar,
    Badge,
    Button,
    EmailChangeCodeForm,
    EmailChangeForm,
    ErrorState,
    MyBookingsPage,
    PageHead,
    PasswordChangeForm,
    Preloader,
    ProfileCard,
    ProfileForm,
  ],
  templateUrl: './profile-page.html',
  host: { class: 'contents' },
})
export class ProfilePage {
  /** The bookings section's address, as the query hands it over (`withComponentInputBinding`). */
  readonly tab = input<string>();
  readonly page = input<string>();
  readonly bookingId = input<string>();

  private readonly profiles = inject(ProfileService);
  private readonly toast = inject(ToastService);
  private readonly locale = inject(LOCALE_ID);
  private readonly session = inject(SessionService);

  /** Only a customer has bookings: a receptionist and an admin see none (BKG-AUTH-001). */
  protected readonly isCustomer = computed(() => this.session.hasRole(UserRole.Customer));

  protected readonly text = PROFILE_TEXT;
  /** The brand's photo behind the page; none once its file failed, so no empty frame is left (FE-PERF-05). */
  protected readonly secondary = ButtonVariant.Secondary;
  protected readonly photoAccept = PRODUCT_CONFIG.photos.formats.join(',');
  private readonly formats = formatPhotoFormats(PRODUCT_CONFIG.photos.formats, this.locale);
  private readonly limit = formatFileSize(PRODUCT_CONFIG.photos.maxUploadBytes, this.locale);
  protected readonly photoHint = PHOTO_TEXT.hint(this.formats, this.limit);

  protected readonly profile = this.profiles.createProfileResource(this.session.isSignedIn);
  protected readonly view = computed(() =>
    this.profile.hasValue() ? buildProfileView(this.profile.value()) : null
  );
  /** The form's values: they change only when the person's own data does, so a new photo leaves what is typed. */
  protected readonly formValue = computed(() => this.view()?.formValue, {
    equal: isSameProfileForm,
  });

  protected readonly save = new RequestState();
  private readonly sentProfile = signal<ProfileFormModel | null>(null);
  protected readonly profileRefusals = computed(() =>
    describeFieldRefusals(this.save.error(), this.sentProfile(), PROFILE_REFUSAL_KIND)
  );

  protected readonly photoRequest = new RequestState();
  private readonly photoTexts = {
    byStatus: {
      413: PHOTO_TEXT.tooLarge(this.limit),
      422: PHOTO_TEXT.wrongType(this.formats),
    },
    fallback: PROFILE_TEXT.photoFailed,
  };
  private readonly photoRefusal = signal<PhotoRefusal | null>(null);
  private readonly photoRefusalTexts: Record<PhotoRefusal, string> = {
    [PhotoRefusal.WrongType]: this.photoTexts.byStatus[422],
    [PhotoRefusal.TooLarge]: this.photoTexts.byStatus[413],
  };
  /** Why the photo was refused, at the photo: a file of another type or above the limit never leaves the browser; the server's answer says the rest (AC-3). */
  protected readonly photoMessage = computed(() => {
    const refusal = this.photoRefusal();
    if (refusal !== null) return this.photoRefusalTexts[refusal];
    const error = this.photoRequest.error();
    return error === null ? null : describeRequestFailure(error, this.photoTexts);
  });

  protected readonly passwordRequest = new RequestState();
  protected readonly passwordOpen = signal(false);
  private readonly sentPassword = signal<PasswordChange | null>(null);
  protected readonly passwordRefusals = computed(() =>
    describeFieldRefusals(this.passwordRequest.error(), this.sentPassword(), PASSWORD_REFUSAL_KIND)
  );

  protected readonly emailChange = new EmailChangeState();
  protected readonly emailStep = EmailChangeStep;

  constructor() {
    // A failure that names no field of a form is a toast (FE-ERR-03); the field errors stay at their fields.
    effect(() => this.showFailureToast(this.save.message()));
    effect(() => this.showFailureToast(this.emailChange.request().message()));
    effect(() => this.showFailureToast(this.passwordRequest.message()));
  }

  private showFailureToast(message: string | null): void {
    if (message !== null) this.toast.showError(message);
  }

  protected saveProfile(change: ProfileFormModel): void {
    this.sentProfile.set(change);
    this.save.run(this.profiles.update(change), {
      texts: { fallback: PROFILE_TEXT.saveFailed },
      done: saved => {
        this.profile.set(saved);
        this.toast.showSuccess(PROFILE_TEXT.saved, { detail: PROFILE_TEXT.savedDetail });
      },
    });
  }

  protected choosePhoto(event: Event): void {
    const chooser = event.target as HTMLInputElement;
    const file = chooser.files?.[0];
    chooser.value = '';
    if (!file) return;
    this.photoRefusal.set(findPhotoRefusal(file, PRODUCT_CONFIG.photos));
    if (this.photoRefusal() !== null) return;
    this.photoRequest.run(this.profiles.replacePhoto(file), {
      texts: this.photoTexts,
      done: saved => this.profile.set(saved),
    });
  }

  /** The e-mail changes with the right code only; the answer is the profile with the new one, so the page and the header show it at once (AC-1). */
  protected confirmEmail(code: string): void {
    this.emailChange.confirm(code, changed => this.profile.set(changed));
  }

  protected changePassword(change: PasswordChange): void {
    const sent = { currentPassword: change.currentPassword, password: change.password };
    this.sentPassword.set(sent);
    this.passwordRequest.run(this.profiles.changePassword(sent), {
      texts: { fallback: PASSWORD_CHANGE_FORM_TEXT.failed },
      done: () => {
        this.closePasswordDialog();
        this.toast.showSuccess(PROFILE_TEXT.passwordChanged, {
          detail: PROFILE_TEXT.passwordChangedDetail,
        });
      },
    });
  }

  protected closePasswordDialog(): void {
    this.passwordOpen.set(false);
    this.sentPassword.set(null);
  }
}
