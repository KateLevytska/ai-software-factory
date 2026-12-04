import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { HttpStatusCode } from '@angular/common/http';
import { BRAND_CONFIG } from '@core/config/brand.config';
import { RuleId } from '@core/config/rule-id.enum';
import { RequestState } from '@core/errors/request-state';
import { SessionService } from '@core/auth/session-service/session-service';
import { UserRole } from '@core/auth/user-role.enum';
import { ROLE_LABELS } from '@core/layout/layout.constants';
import {
  Booking,
  BookingTab,
  Me,
  PasswordChangeInput,
  ProfileInput,
  StayInput,
} from '@shared/api/generated/api-models';
import { ReviewDraft } from '@shared/models/review-draft.model';
import { StayChangeModel, StayChangeQuery } from '@shared/models/stay-change.model';
import { ConfirmService } from '@shared/services/confirm-service/confirm-service';
import { ToastService } from '@shared/services/toast-service/toast-service';
import { PhotoBackdrop } from '@shared/ui/photo-backdrop/photo-backdrop';
import { ProfileCard } from '@shared/ui/profile-card/profile-card';
import { ReviewDialog } from '@shared/ui/review-dialog/review-dialog';
import { SegmentTabs } from '@shared/ui/segment-tabs/segment-tabs';
import { StayChangeDialog } from '@shared/ui/stay-change-dialog/stay-change-dialog';
import { buildStayLimits } from '@shared/utils/build-stay-limits.util';
import { chooseLoadStatus } from '@shared/utils/choose-load-status.util';
import { AlertMessage } from '@shared/ui/alert-message/alert-message';
import { AccountActions } from './components/account-actions/account-actions';
import { MyBookingsList } from './components/my-bookings-list/my-bookings-list';
import { BookingDetailsDialog } from './components/booking-details-dialog/booking-details-dialog';
import { EmailDialog } from './components/email-dialog/email-dialog';
import { PasswordDialog } from './components/password-dialog/password-dialog';
import { PersonalForm } from './components/personal-form/personal-form';
import {
  BOOKING_TABS,
  MY_BOOKINGS_TEXT,
  PROFILE_TEXT,
  REVIEW_TEXT,
} from './models/profile.constants';
import { MyBookingsService } from './services/my-bookings-service/my-bookings-service';
import { ProfileService } from './services/profile-service/profile-service';

const CHANGE_FAILURES = {
  fallback: MY_BOOKINGS_TEXT.changeFailed,
  byRule: {
    [RuleId.BkgInv001]: MY_BOOKINGS_TEXT.taken,
    [RuleId.BkgLc002]: MY_BOOKINGS_TEXT.tooLate,
  },
};

/**
 * The profile (pattern account-profile, DEF-UI-05, DEF-ACC-12): photo, name with the role, e-mail
 * and whether it is confirmed, the name and phone, the password and the e-mail changes; a customer
 * also sees My bookings — upcoming, past, cancelled — and changes, cancels or reviews them.
 */
@Component({
  selector: 'ht-profile-page',
  imports: [
    PhotoBackdrop,
    ProfileCard,
    ReviewDialog,
    SegmentTabs,
    StayChangeDialog,
    AccountActions,
    AlertMessage,
    MyBookingsList,
    BookingDetailsDialog,
    EmailDialog,
    PasswordDialog,
    PersonalForm,
  ],
  providers: [MyBookingsService],
  templateUrl: './profile-page.html',
})
export class ProfilePage {
  private readonly session = inject(SessionService);
  private readonly profile = inject(ProfileService);
  private readonly toast = inject(ToastService);
  private readonly confirmations = inject(ConfirmService);
  protected readonly bookings = inject(MyBookingsService);

  /** A booking a notification names (BKG-NTF-001): its details open. */
  readonly booking = input<string>();

  protected readonly text = PROFILE_TEXT;
  protected readonly bookingsText = MY_BOOKINGS_TEXT;
  protected readonly reviewText = REVIEW_TEXT;
  protected readonly tabs = BOOKING_TABS;
  protected readonly backdrop = BRAND_CONFIG.profilePhotoSrc;
  protected readonly limits = buildStayLimits(new Date());
  protected readonly me = this.session.user;
  protected readonly roleLabel = computed(() => {
    const me = this.me();
    return me ? ROLE_LABELS[me.role] : '';
  });
  protected readonly personal = computed(() => ({
    firstName: this.me()?.firstName ?? '',
    lastName: this.me()?.lastName ?? '',
    phone: this.me()?.phone ?? '',
  }));
  protected readonly isCustomer = computed(() => this.session.hasRole(UserRole.Customer));
  protected readonly selected = signal<Booking | null>(null);
  protected readonly detailsOpen = signal(false);
  protected readonly changeOpen = signal(false);
  protected readonly reviewOpen = signal(false);
  protected readonly passwordOpen = signal(false);
  protected readonly emailOpen = signal(false);
  protected readonly emailSentTo = signal<string | null>(null);
  protected readonly changeInitial = computed<StayChangeModel | null>(() => {
    const booking = this.selected();
    return (
      booking && {
        city: booking.city,
        stay: { checkIn: booking.checkIn, checkOut: booking.checkOut },
        guests: booking.guests,
        hotelId: booking.hotelId,
        roomId: booking.roomId,
      }
    );
  });
  protected readonly changeDialog = computed(() =>
    this.changeOpen() ? this.changeInitial() : null
  );
  protected readonly listStatus = computed(() =>
    chooseLoadStatus({
      loading: this.bookings.list.isLoading(),
      failed: Boolean(this.bookings.list.error()),
      empty: !this.bookings.items().length,
    })
  );
  protected readonly reviewSubject = computed(() => {
    const booking = this.selected();
    return {
      name: booking?.hotelName ?? '',
      place: booking?.city ?? '',
      photo: booking?.photoUrl ?? null,
      score: null,
    };
  });
  protected readonly saveRequest = new RequestState();
  protected readonly accountRequest = new RequestState();
  protected readonly bookingRequest = new RequestState();

  constructor() {
    effect(() => {
      const id = this.booking();
      if (id)
        this.bookingRequest.run(this.bookings.read(id), {
          texts: CHANGE_FAILURES,
          done: booking => this.openDetails(booking),
        });
    });
  }

  protected savePersonal(personal: ProfileInput): void {
    this.saveRequest.run(this.profile.update(personal), {
      texts: { fallback: PROFILE_TEXT.saveFailed },
      done: me => this.keep(me, PROFILE_TEXT.saved),
    });
  }

  protected changePhoto(file: File): void {
    this.saveRequest.run(this.profile.changePhoto(file), {
      texts: { fallback: PROFILE_TEXT.photoFailed },
      done: me => this.keep(me, PROFILE_TEXT.photoSaved),
    });
  }

  protected changePassword(passwords: PasswordChangeInput): void {
    this.accountRequest.run(this.profile.changePassword(passwords), {
      texts: { fallback: PROFILE_TEXT.wrongCurrent },
      done: () => {
        this.passwordOpen.set(false);
        this.toast.showSuccess(PROFILE_TEXT.passwordChanged);
      },
    });
  }

  protected askForEmailCode(email: string): void {
    this.accountRequest.run(this.profile.startEmailChange(email), {
      texts: {
        fallback: PROFILE_TEXT.saveFailed,
        byStatus: { [HttpStatusCode.Conflict]: PROFILE_TEXT.emailTaken },
      },
      done: () => this.emailSentTo.set(email),
    });
  }

  protected confirmEmailCode(code: string): void {
    this.accountRequest.run(this.profile.confirmEmailChange(code), {
      texts: { fallback: PROFILE_TEXT.codeFailure },
      done: me => {
        this.emailOpen.set(false);
        this.emailSentTo.set(null);
        this.keep(me, PROFILE_TEXT.emailChanged);
      },
    });
  }

  protected selectTab(tab: string): void {
    this.bookings.chooseTab(tab as BookingTab);
  }

  protected openDetails(booking: Booking): void {
    this.selected.set(booking);
    this.detailsOpen.set(true);
  }

  protected openChange(booking: Booking): void {
    this.selected.set(booking);
    this.changeOpen.set(true);
  }

  protected openReview(booking: Booking): void {
    this.selected.set(booking);
    this.reviewOpen.set(true);
  }

  protected askChoices(query: StayChangeQuery | undefined): void {
    const booking = this.selected();
    if (booking) this.bookings.askChoices(booking.id, query);
  }

  protected async change(stay: StayInput): Promise<void> {
    const booking = this.selected();
    const sure = await this.confirmations.ask({
      header: MY_BOOKINGS_TEXT.changeTitle,
      message: MY_BOOKINGS_TEXT.changeConfirm,
      accept: MY_BOOKINGS_TEXT.change,
      reject: MY_BOOKINGS_TEXT.back,
    });
    if (!booking || !sure) return;
    this.bookingRequest.run(this.bookings.change(booking.id, stay), {
      texts: CHANGE_FAILURES,
      done: () => this.finish(MY_BOOKINGS_TEXT.changed),
    });
  }

  protected async cancel(booking: Booking): Promise<void> {
    const sure = await this.confirmations.ask({
      header: MY_BOOKINGS_TEXT.cancelTitle,
      message: MY_BOOKINGS_TEXT.cancelMessage,
      accept: MY_BOOKINGS_TEXT.cancel,
      reject: MY_BOOKINGS_TEXT.back,
      danger: true,
    });
    if (!sure) return;
    this.bookingRequest.run(this.bookings.cancel(booking.id), {
      texts: CHANGE_FAILURES,
      done: () => this.finish(MY_BOOKINGS_TEXT.cancelled),
    });
  }

  protected sendReview(draft: ReviewDraft): void {
    const booking = this.selected();
    if (!booking) return;
    const review = {
      ...(draft.rating ? { rating: draft.rating } : {}),
      ...(draft.comment.trim() ? { comment: draft.comment.trim() } : {}),
    };
    this.bookingRequest.run(this.bookings.review(booking.id, review), {
      texts: { fallback: MY_BOOKINGS_TEXT.reviewFailed },
      done: () => this.finish(MY_BOOKINGS_TEXT.reviewSent),
    });
  }

  private finish(text: string): void {
    this.changeOpen.set(false);
    this.reviewOpen.set(false);
    this.toast.showSuccess(text);
    this.bookings.reload();
  }

  private keep(me: Me, text: string): void {
    this.session.updateUser(me);
    this.toast.showSuccess(text);
  }
}
