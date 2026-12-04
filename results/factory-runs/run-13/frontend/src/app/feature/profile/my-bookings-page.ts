import { HttpStatusCode } from '@angular/common/http';
import { Component, computed, inject, input, signal } from '@angular/core';
import { Router } from '@angular/router';
import { RequestState } from '@core/errors/request-state';
import { RuleId } from '@core/config/rule-id.enum';
import { describeRequestFailure } from '@core/errors/describe-request-failure.util';
import { toAppError } from '@core/errors/to-app-error';
import { AppRoute } from '@core/routing/app-route.enum';
import { BookingTab } from '@shared/api/generated/api-models';
import { BOOKING_TABS } from '@shared/models/booking-tabs.constants';
import { ButtonVariant } from '@shared/models/button-variant.enum';
import { ConfirmDialogVariant } from '@shared/models/confirm-dialog-variant.enum';
import { ToastService } from '@shared/services/toast-service/toast-service';
import { Alert } from '@shared/ui/alert/alert';
import { ConfirmDialog } from '@shared/ui/confirm-dialog/confirm-dialog';
import { ListView } from '@shared/models/list-view.enum';
import { SkeletonCardVariant } from '@shared/models/skeleton-card-variant.enum';
import { EmptyState } from '@shared/ui/empty-state/empty-state';
import { ErrorState } from '@shared/ui/error-state/error-state';
import { LinkButton } from '@shared/ui/link-button/link-button';
import { Pager } from '@shared/ui/pager/pager';
import { SkeletonCard } from '@shared/ui/skeleton-card/skeleton-card';
import { Tabs } from '@shared/ui/tabs/tabs';
import { Button } from '@shared/ui/button/button';
import { ReviewDialog } from './components/review-dialog/review-dialog';
import { listRange } from '@shared/utils/list-range.util';
import { BookingDetailsDialog } from './components/booking-details-dialog/booking-details-dialog';
import { MyBookingCard } from './components/my-booking-card/my-booking-card';
import {
  MY_BOOKINGS_EMPTY_TEXT,
  MY_BOOKINGS_LOAD_FAILURE_TEXTS,
  MY_BOOKINGS_TEXT,
  REVIEW_TEXT,
} from './models/my-bookings.constants';
import { FIRST_PAGE, MY_BOOKINGS_CONFIG } from './my-bookings.config';
import { MyBookingsService } from './services/my-bookings-service/my-bookings-service';
import { buildMyBookingsQuery } from './utils/build-my-bookings-query.util';
import { describeFieldRefusals } from '@shared/validators/describe-field-refusals.util';
import { REVIEW_FAILURE_TEXTS, REVIEW_REFUSAL_KIND } from './models/review-refusal.constants';
import { buildSentReview } from './utils/build-sent-review.util';
import { markReviewed } from './utils/mark-reviewed.util';
import { ReviewDialogView } from './models/review-dialog-view.enum';
import { findBookingDetailsView } from './utils/find-booking-details-view.util';
import { readMyBookingsParams } from './utils/read-my-bookings-params.util';
import type {
  MyBookingCardViewModel,
  MyBookingsParams,
  ReviewChange,
} from './models/my-bookings.model';

/**
 * The customer's bookings on `/profile` (UC-8, BKG-AUTH-001): three tabs, the API's order in pages,
 * a card each, and the details of one in a dialog. The tab, the page and the open booking are in the
 * address, so the same address shows the same thing and a booking's id opens its details (another
 * customer's id says it was not found). Owns the reads and what they say of their failure (FE-SPLIT-01).
 */
@Component({
  selector: 'ht-my-bookings-page',
  imports: [
    Alert,
    ConfirmDialog,
    BookingDetailsDialog,
    Button,
    EmptyState,
    ErrorState,
    LinkButton,
    MyBookingCard,
    Pager,
    ReviewDialog,
    SkeletonCard,
    Tabs,
  ],
  templateUrl: './my-bookings-page.html',
  host: { class: 'contents' },
})
export class MyBookingsPage {
  /** The section's address, as the query hands it over (`withComponentInputBinding` through the profile page). */
  readonly tab = input<string>();
  readonly page = input<string>();
  readonly bookingId = input<string>();

  private readonly router = inject(Router);
  private readonly bookings = inject(MyBookingsService);
  private readonly toast = inject(ToastService);

  protected readonly text = MY_BOOKINGS_TEXT;
  protected readonly tabs = BOOKING_TABS;
  protected readonly views = ListView;
  protected readonly secondary = ButtonVariant.Secondary;
  protected readonly hotelsLink = ['/', AppRoute.Hotels];
  protected readonly skeletons = listRange(1, MY_BOOKINGS_CONFIG.skeletonCount);
  protected readonly skeletonVariant = SkeletonCardVariant.Default;

  protected readonly params = computed<MyBookingsParams>(() =>
    readMyBookingsParams({ tab: this.tab(), page: this.page(), bookingId: this.bookingId() })
  );
  private readonly list = this.bookings.createListResource(this.params);
  private readonly details = this.bookings.createDetailsResource(this.params);

  protected readonly shown = computed(() => (this.list.hasValue() ? this.list.value() : undefined));
  protected readonly view = computed(() => {
    if (this.list.isLoading()) return ListView.Loading;
    if (this.list.error()) return ListView.Error;
    const loaded = this.shown();
    if (!loaded) return ListView.Loading;
    return loaded.items.length === 0 ? ListView.Empty : ListView.Loaded;
  });
  /** The page's bookings, those reviewed in this visit already showing «Відгук залишено». */
  protected readonly items = computed(() =>
    markReviewed(this.shown()?.items ?? [], this.reviewedIds())
  );
  protected readonly empty = computed(() => MY_BOOKINGS_EMPTY_TEXT[this.params().tab]);
  /** An empty «Майбутні» leads to the hotels, where a booking begins; the other tabs only say what comes into them. */
  protected readonly offersHotels = computed(() => this.params().tab === BookingTab.Upcoming);
  protected readonly errorHint = computed(() =>
    describeRequestFailure(toAppError(this.list.error()), MY_BOOKINGS_LOAD_FAILURE_TEXTS)
  );

  /** The dialog opens as soon as the address names a booking; it shows the loading state until the read answers. */
  protected readonly detailsOpen = computed(() => this.params().bookingId !== null);
  protected readonly detailsView = computed(() =>
    findBookingDetailsView(this.details.error(), this.details.isLoading())
  );
  protected readonly detailsBooking = computed(() =>
    this.details.hasValue() ? this.details.value() : null
  );

  /** The booking the cancellation question is about; none while it is closed. */
  protected readonly cancelTarget = signal<MyBookingCardViewModel | null>(null);
  protected readonly cancelOpen = computed(() => this.cancelTarget() !== null);
  protected readonly cancelVariant = ConfirmDialogVariant.Danger;
  protected readonly cancelling = new RequestState();
  protected readonly cancelQuestion = computed(() => {
    const booking = this.cancelTarget();
    return booking ? MY_BOOKINGS_TEXT.cancelQuestion(booking.hotelName, booking.dates) : '';
  });

  /** The booking the review is about; it stays while the dialog closes, so nothing changes under it. */
  protected readonly reviewTarget = signal<MyBookingCardViewModel | null>(null);
  protected readonly reviewOpen = signal(false);
  protected readonly reviewView = signal(ReviewDialogView.Form);
  protected readonly reviewing = new RequestState();
  private readonly sentReview = signal<Partial<Record<keyof ReviewChange, string>> | null>(null);
  protected readonly reviewRefusals = computed(() =>
    describeFieldRefusals(this.reviewing.error(), this.sentReview(), REVIEW_REFUSAL_KIND)
  );
  /** The words of a failure no field of the dialog explains; a refusal that names a field shows at that field instead. */
  protected readonly reviewFailure = computed(() => {
    const error = this.reviewing.error();
    const refused = Object.keys(this.reviewRefusals()).length > 0;
    return error === null || refused ? null : describeRequestFailure(error, REVIEW_FAILURE_TEXTS);
  });
  private readonly reviewedIds = signal<readonly string[]>([]);
  private readonly reviewHotelId = computed(() => this.reviewTarget()?.hotelId ?? null);
  private readonly hotelScore = this.bookings.createHotelScoreResource(this.reviewHotelId);
  protected readonly score = computed(() =>
    this.hotelScore.hasValue() ? this.hotelScore.value() : null
  );

  protected askReview(bookingId: string): void {
    const booking = this.shown()?.items.find(item => item.id === bookingId) ?? null;
    if (!booking) return;
    this.reviewing.reset();
    this.reviewView.set(ReviewDialogView.Form);
    this.reviewTarget.set(booking);
    this.reviewOpen.set(true);
  }

  protected closeReview(): void {
    this.reviewOpen.set(false);
  }

  /** One review per completed stay (BKG-REV-001): on a 409 the booking is read again, so the action goes or appears as the API says. */
  protected sendReview(change: ReviewChange): void {
    const booking = this.reviewTarget();
    if (!booking) return;
    this.sentReview.set(buildSentReview(change));
    this.reviewing.run(this.bookings.review(booking.id, change), {
      texts: REVIEW_FAILURE_TEXTS,
      done: () => {
        this.reviewOpen.set(false);
        this.reviewedIds.update(ids => [...ids, booking.id]);
        this.toast.showSuccess(REVIEW_TEXT.thanks, {
          detail: REVIEW_TEXT.thanksHint(booking.hotelName),
        });
      },
      failed: error => {
        if (error.status !== HttpStatusCode.Conflict) return;
        this.reviewView.set(ReviewDialogView.Conflict);
        this.list.reload();
      },
    });
  }

  protected askCancel(bookingId: string): void {
    const booking = this.shown()?.items.find(item => item.id === bookingId) ?? null;
    this.cancelling.reset();
    this.cancelTarget.set(booking);
  }

  /** «Назад», ×, Escape or a click outside: nothing is sent; a refusal shown meanwhile means the list is stale, so it is read again. */
  protected closeCancel(): void {
    const refused = this.cancelling.message() !== null;
    this.cancelTarget.set(null);
    if (refused) this.list.reload();
  }

  /** The cancellation is confirmed: the booking leaves the open tabs for «Скасовані», where the person is taken. */
  protected cancel(): void {
    const booking = this.cancelTarget();
    if (!booking) return;
    this.cancelling.run(this.bookings.cancel(booking.id), {
      texts: {
        byRule: { [RuleId.BkgLc002]: MY_BOOKINGS_TEXT.cancelWindowClosed },
        fallback: MY_BOOKINGS_TEXT.cancelFailed,
      },
      done: () => {
        this.cancelTarget.set(null);
        this.toast.showSuccess(MY_BOOKINGS_TEXT.cancelled, {
          detail: MY_BOOKINGS_TEXT.cancelledHint,
        });
        this.show({ tab: BookingTab.Cancelled, page: FIRST_PAGE, bookingId: null });
      },
    });
  }

  protected showTab(tab: string): void {
    this.show({ tab: readMyBookingsParams({ tab }).tab, page: FIRST_PAGE, bookingId: null });
  }

  protected showPage(page: number): void {
    this.show({ ...this.params(), page, bookingId: null });
  }

  protected openDetails(bookingId: string): void {
    this.show({ ...this.params(), bookingId });
  }

  protected closeDetails(): void {
    this.show({ ...this.params(), bookingId: null });
  }

  protected retryList(): void {
    this.list.reload();
  }

  protected retryDetails(): void {
    this.details.reload();
  }

  private show(params: MyBookingsParams): void {
    void this.router.navigate(['/', AppRoute.Profile], {
      queryParams: buildMyBookingsQuery(params),
    });
  }
}
