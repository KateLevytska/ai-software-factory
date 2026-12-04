import { NgOptimizedImage } from '@angular/common';
import {
  Component,
  LOCALE_ID,
  computed,
  effect,
  inject,
  input,
  linkedSignal,
  signal,
  untracked,
} from '@angular/core';
import { NotificationsService } from '@core/notifications/notifications-service/notifications-service';
import { FormField, form } from '@angular/forms/signals';
import { Router } from '@angular/router';
import { BRAND_CONFIG } from '@core/config/brand.config';
import { SessionService } from '@core/auth/session-service/session-service';
import { AppRoute } from '@core/routing/app-route.enum';
import { buildBookingLink } from '@core/routing/build-booking-link.util';
import { DeskAction } from '@shared/api/generated/api-models';
import { ROLE_LABELS } from '@core/layout/layout.constants';
import { ListView } from '@shared/models/list-view.enum';
import { DESK_TEXT } from '@shared/models/desk.constants';
import { formatFullName } from '@shared/utils/format-full-name.util';
import { describeRequestFailure } from '@core/errors/describe-request-failure.util';
import { toAppError } from '@core/errors/to-app-error';
import { ButtonType } from '@shared/models/button-type.enum';
import { ButtonVariant } from '@shared/models/button-variant.enum';
import { SkeletonCardVariant } from '@shared/models/skeleton-card-variant.enum';
import { TextFieldType } from '@shared/models/text-field-type.enum';
import { BookingGrid } from '@shared/ui/booking-grid/booking-grid';
import { Button } from '@shared/ui/button/button';
import { DateRangeField } from '@shared/ui/date-range-field/date-range-field';
import { DeskFilter } from '@shared/ui/desk-filter/desk-filter';
import { EmptyState } from '@shared/ui/empty-state/empty-state';
import { ErrorState } from '@shared/ui/error-state/error-state';
import { Icon } from '@shared/ui/icon/icon';
import { LinkButton } from '@shared/ui/link-button/link-button';
import { MultiselectField } from '@shared/ui/multiselect-field/multiselect-field';
import { PageHead } from '@shared/ui/page-head/page-head';
import { Pager } from '@shared/ui/pager/pager';
import { PhotoBackdrop } from '@shared/ui/photo-backdrop/photo-backdrop';
import { SelectField } from '@shared/ui/select-field/select-field';
import { SkeletonCard } from '@shared/ui/skeleton-card/skeleton-card';
import { TextField } from '@shared/ui/text-field/text-field';
import { findPluralNoun } from '@shared/utils/find-plural-noun.util';
import { formatStayRange } from '@shared/utils/format-stay-range.util';
import { isSameQuery } from '@shared/utils/is-same-query.util';
import { listRange } from '@shared/utils/list-range.util';
import { RECEPTION_CONFIG } from './reception.config';
import { AnswerDialog } from './components/answer-dialog/answer-dialog';
import { NewBookingDialog } from './components/new-booking-dialog/new-booking-dialog';
import { ReceptionCard } from './components/reception-card/reception-card';
import { EMPTY_DESK_CRITERIA } from './models/desk-defaults.constants';
import type { DeskActionRequest, DeskCriteria, DeskFilterModel } from './models/desk.model';
import { ReceptionQueryParam } from './models/reception-query-param.enum';
import {
  BOOKING_WORDS,
  LOAD_FAILURE_TEXTS,
  RECEPTION_TEXT,
  STATE_OPTIONS,
} from './models/reception.constants';
import { AnswerState } from './services/answer-state/answer-state';
import { DeskService } from './services/desk-service/desk-service';
import { NewBookingState } from './services/new-booking-state/new-booking-state';
import { buildDeskCriteria } from './utils/build-desk-criteria.util';
import { buildDeskFilterModel } from './utils/build-desk-filter-model.util';
import { buildDeskQuery } from './utils/build-desk-query.util';
import { listDeskRooms } from './utils/list-desk-rooms.util';
import { readDeskCriteria } from './utils/read-desk-criteria.util';

/**
 * The front desk's list of bookings (`/reception`, UC-15, BKG-DESK-001): the receptionist's
 * bookings in the API's order with their count in words, narrowed by a period, a hotel (only for one
 * who serves several), a room, the states and a guest's name or phone. Everything chosen is in the
 * URL — the page reads it, so the same address shows the same list — and «Знайти» navigates to the
 * new one. A booking's id in the URL (`bookingId`, from its notification) shows only that booking.
 * The answers and the cancellation ask here; the change opens its own page; «Створити» opens the dialog of a new booking (UC-18), and a created booking is in the list at once.
 */
@Component({
  selector: 'ht-reception-page',
  imports: [
    AnswerDialog,
    BookingGrid,
    Button,
    DateRangeField,
    DeskFilter,
    EmptyState,
    ErrorState,
    FormField,
    Icon,
    LinkButton,
    MultiselectField,
    NewBookingDialog,
    NgOptimizedImage,
    PageHead,
    Pager,
    PhotoBackdrop,
    ReceptionCard,
    SelectField,
    SkeletonCard,
    TextField,
  ],
  templateUrl: './reception-page.html',
  host: { class: 'flex flex-1 flex-col' },
})
export class ReceptionPage {
  /** The filter, as the URL's query hands it over (`withComponentInputBinding`). */
  readonly from = input<string>();
  readonly to = input<string>();
  readonly hotelId = input<string>();
  readonly roomId = input<string>();
  readonly status = input<string | string[]>();
  readonly guest = input<string>();
  readonly page = input<string>();
  readonly bookingId = input<string>();

  private readonly router = inject(Router);
  private readonly locale = inject(LOCALE_ID);
  private readonly session = inject(SessionService);
  private readonly notifications = inject(NotificationsService);
  private seenArrivals = this.notifications.arrivals();
  protected readonly text = RECEPTION_TEXT;
  protected readonly deskText = DESK_TEXT;
  protected readonly views = ListView;
  protected readonly photo = signal<string | null>(BRAND_CONFIG.profilePhotoSrc);
  protected readonly submitType = ButtonType.Submit;
  /** A guest's name or phone is plain text: an e-mail field would stop the form's submit at the browser's own check. */
  protected readonly guestType = TextFieldType.Text;
  protected readonly primary = ButtonVariant.Primary;
  protected readonly secondary = ButtonVariant.Secondary;
  protected readonly deskSkeleton = SkeletonCardVariant.Desk;
  protected readonly receptionLink = ['/', AppRoute.Reception];
  protected readonly stateOptions = STATE_OPTIONS;
  protected readonly skeletons = listRange(1, RECEPTION_CONFIG.skeletonCount);

  /** What the URL asks. */
  protected readonly criteria = computed<DeskCriteria>(() =>
    readDeskCriteria({
      [ReceptionQueryParam.From]: this.from(),
      [ReceptionQueryParam.To]: this.to(),
      [ReceptionQueryParam.HotelId]: this.hotelId(),
      [ReceptionQueryParam.RoomId]: this.roomId(),
      [ReceptionQueryParam.Status]: this.status(),
      [ReceptionQueryParam.Guest]: this.guest(),
      [ReceptionQueryParam.Page]: this.page(),
      [ReceptionQueryParam.BookingId]: this.bookingId(),
    })
  );
  private readonly desk = inject(DeskService);
  private readonly pageResource = this.desk.createBookingsResource(this.criteria);
  private readonly openedResource = this.desk.createOpenedBookingResource(this.criteria);
  private readonly hotels = this.desk.createHotelsResource();

  /** The filter's fields: a draft of the URL's filter until «Знайти» is pressed. */
  protected readonly model = linkedSignal<DeskFilterModel>(() =>
    buildDeskFilterModel(this.criteria(), this.openedHotelId())
  );
  protected readonly filterForm = form(this.model);

  protected readonly greeting = computed(() => {
    const user = this.session.user();
    return user ? RECEPTION_TEXT.greeting(formatFullName(user), ROLE_LABELS[user.role]) : '';
  });
  /** Hotels the receptionist serves: the hotel filter and the hotel on a card are shown only for several. */
  protected readonly serveSeveral = computed(
    () => this.hotels.hasValue() && this.hotels.value().hotelOptions.length > 1
  );
  protected readonly lead = computed(() =>
    this.serveSeveral() ? DESK_TEXT.leadMany : DESK_TEXT.leadOne
  );
  protected readonly hotelOptions = computed(() =>
    this.hotels.hasValue() ? this.hotels.value().hotelOptions : []
  );
  protected readonly roomOptions = computed(() =>
    this.hotels.hasValue()
      ? listDeskRooms(this.hotels.value().roomOptions, this.model().hotelId)
      : []
  );
  /** Says why the hotel and room offer nothing, when they could not be loaded (FE-ERR-02). */
  protected readonly hotelsHint = computed(() =>
    this.hotels.error() ? RECEPTION_TEXT.hotelsFailed : undefined
  );

  /** What is read: the filter's page, or the one booking of a notification. */
  private readonly bookings = computed(() =>
    this.opened() ? this.openedResource : this.pageResource
  );

  protected readonly view = computed(() => {
    if (this.bookings().isLoading()) return ListView.Loading;
    if (this.bookings().error()) return ListView.Error;
    const list = this.list();
    if (!list) return ListView.Loading;
    return list.items.length === 0 ? ListView.Empty : ListView.Loaded;
  });
  /** The answer, once there is one: a failed request has none, and reading it would throw. */
  protected readonly list = computed(() =>
    this.bookings().hasValue() ? this.bookings().value() : undefined
  );
  /** Why the bookings could not be read, by what failed (FE-ERR-05). */
  protected readonly errorHint = computed(() =>
    describeRequestFailure(toAppError(this.bookings().error()), LOAD_FAILURE_TEXTS)
  );
  /** The count and «Створити» belong to a list that has been read: not while it loads or after it failed. */
  protected readonly showsCount = computed(
    () => this.view() === ListView.Loaded || this.view() === ListView.Empty
  );
  /** The answers to bookings (UC-16): the question, its request and what the person sees of the result. */
  protected readonly answers = new AnswerState({
    list: () => this.list(),
    replace: list => this.bookings().value.set(list),
    reload: () => this.bookings().reload(),
  });
  /** The new booking (UC-18): the dialog, the free rooms it asks and the request; a created booking has the list read again. */
  protected readonly newBooking = new NewBookingState(() => this.bookings().reload());
  protected readonly searching = computed(() => this.view() === ListView.Loading);
  protected readonly opened = computed(() => this.criteria().bookingId !== null);
  /** The hotel that holds the booking of a notification: the filter shows it beside the booking's period. */
  private readonly openedHotelId = computed(() =>
    this.opened() ? (this.list()?.items[0]?.hotelId ?? null) : null
  );
  /** «14 бронювань», and «на 10 груд. – 13 груд.» once a period is chosen. */
  protected readonly countText = computed(() => {
    const list = this.list();
    if (this.opened()) return RECEPTION_TEXT.opened;
    if (!list || this.view() === ListView.Loading) return '';
    const bookings = `${list.total} ${findPluralNoun(BOOKING_WORDS, list.total, this.locale)}`;
    const stay = this.criteria().stay;
    return stay
      ? RECEPTION_TEXT.countOnPeriod(
          bookings,
          formatStayRange(stay.checkIn, stay.checkOut, this.locale)
        )
      : bookings;
  });

  constructor() {
    // A newer notification than the last one seen: a booking was made or changed, so the list is read again (UC-14).
    effect(() => {
      const arrivals = this.notifications.arrivals();
      if (arrivals === this.seenArrivals) return;
      this.seenArrivals = arrivals;
      untracked(() => this.bookings().reload());
    });
  }

  /** «Знайти»: the filter's fields go to their address; the same address asks again instead. */
  protected search(): void {
    this.show(buildDeskCriteria(this.model(), this.roomOptions(), this.serveSeveral()));
  }

  /** A card's action: «Змінити» opens the change form (UC-17); the others ask their question first (UC-16, UC-17). */
  protected handleAction(request: DeskActionRequest): void {
    if (request.action === DeskAction.Change) {
      void this.router.navigate(buildBookingLink(AppRoute.ReceptionChange, request.bookingId));
      return;
    }
    this.answers.ask(request);
  }

  protected showPage(page: number): void {
    this.show({ ...this.criteria(), page });
  }

  /** Clears every condition: every booking again. */
  protected reset(): void {
    this.show(EMPTY_DESK_CRITERIA);
  }

  /** The brand's photo did not load: no empty frame is left (FE-PERF-05). */
  protected hidePhoto(): void {
    this.photo.set(null);
  }

  protected retry(): void {
    this.bookings().reload();
  }

  private show(criteria: DeskCriteria): void {
    const asked = buildDeskQuery(criteria);
    const changed = !isSameQuery(asked, buildDeskQuery(this.criteria()));
    if (changed) void this.router.navigate(this.receptionLink, { queryParams: asked });
    else this.bookings().reload();
  }
}
