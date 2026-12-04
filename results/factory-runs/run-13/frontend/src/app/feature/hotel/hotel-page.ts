import { HttpStatusCode } from '@angular/common/http';
import { Component, LOCALE_ID, computed, effect, inject, input, linkedSignal } from '@angular/core';
import { FormField, form, max, min, submit, validate } from '@angular/forms/signals';
import { Router } from '@angular/router';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { toAppError } from '@core/errors/to-app-error';
import { AppRoute } from '@core/routing/app-route.enum';
import { CATEGORY_TEXT } from '@shared/models/room-category-text.constants';
import { ButtonType } from '@shared/models/button-type.enum';
import { ButtonVariant } from '@shared/models/button-variant.enum';
import { GUEST_WORDS } from '@shared/models/guest-words.constants';
import { SearchPanelVariant } from '@shared/models/search-panel-variant.enum';
import { Button } from '@shared/ui/button/button';
import { DateRangeField } from '@shared/ui/date-range-field/date-range-field';
import { EmptyState } from '@shared/ui/empty-state/empty-state';
import { ErrorState } from '@shared/ui/error-state/error-state';
import { Icon } from '@shared/ui/icon/icon';
import { LinkButton } from '@shared/ui/link-button/link-button';
import { PhotoBackdrop } from '@shared/ui/photo-backdrop/photo-backdrop';
import { Preloader } from '@shared/ui/preloader/preloader';
import { RoomsSection } from '@shared/ui/rooms-section/rooms-section';
import { SearchPanel } from '@shared/ui/search-panel/search-panel';
import { SelectField } from '@shared/ui/select-field/select-field';
import { StepperField } from '@shared/ui/stepper-field/stepper-field';
import { hasFailedField } from '@shared/utils/has-failed-field.util';
import { showSearch } from '@shared/utils/show-search.util';
import { listFailedFields } from '@shared/utils/list-failed-fields.util';
import { applySearchRules } from '@shared/validators/search-rules.validator';
import { ROOM_FIELD_BY_PARAM } from './models/room-search-field.constants';
import { findPluralNoun } from '@shared/utils/find-plural-noun.util';
import { findZoneToday } from '@shared/utils/find-zone-today.util';
import { findStayBounds } from '@shared/utils/find-stay-bounds.util';
import { validateStay } from '@shared/utils/validate-stay.util';
import { HOTEL_CONFIG } from './hotel.config';
import { HotelOverview } from './components/hotel-overview/hotel-overview';
import { RoomDialog } from './components/room-dialog/room-dialog';
import { RoomResults } from './components/room-results/room-results';
import { HotelQueryParam } from './models/hotel-query-param.enum';
import { HotelView, RoomsView } from './models/hotel-view.enum';
import { ROOM_COUNT_WORDS } from '@shared/models/room-words.constants';
import { HOTEL_TEXT, ROOM_OFFER_WORDS } from './models/hotel.constants';
import { RoomSearchField } from './models/room-search-field.enum';
import type { RoomOfferViewModel } from '@shared/models/room-offers.model';
import type { RoomSearchCriteria, RoomSearchFormModel } from './models/rooms.model';
import { HotelDetailsService } from './services/hotel-details-service/hotel-details-service';
import { RoomBookingService } from './services/room-booking-service/room-booking-service';
import { RoomsService } from './services/rooms-service/rooms-service';
import { buildRoomQuery } from './utils/build-room-query.util';
import { readRoomSearch } from './utils/read-room-search.util';
import { toRoomCategory } from './utils/to-room-category.util';

/**
 * A hotel's public page (`/hotels/:hotelId`, UC-3, BKG-RES-001): its photos, description, amenities,
 * score and map, and the search of its free rooms. The stay, the guests, the rooms and the category
 * are in the URL — the hotels list hands its stay and guests over — so the same address shows the
 * same rooms; a change navigates to the new one. Dates outside the booking window send nothing; a 422
 * shows at its field.
 */
@Component({
  selector: 'ht-hotel-page',
  imports: [
    Button,
    DateRangeField,
    EmptyState,
    ErrorState,
    FormField,
    HotelOverview,
    Icon,
    LinkButton,
    PhotoBackdrop,
    Preloader,
    RoomDialog,
    RoomResults,
    RoomsSection,
    SearchPanel,
    SelectField,
    StepperField,
  ],
  providers: [RoomBookingService],
  templateUrl: './hotel-page.html',
  host: { class: 'flex flex-1 flex-col' },
})
export class HotelPage {
  /** The hotel, from the address's path; the search, from its query (`withComponentInputBinding`). */
  readonly hotelId = input.required<string>();
  readonly checkIn = input<string>();
  readonly checkOut = input<string>();
  readonly guests = input<string>();
  readonly rooms = input<string>();
  readonly category = input<string>();

  private readonly router = inject(Router);
  private readonly locale = inject(LOCALE_ID);
  private readonly now = new Date();
  private readonly stayLimits = PRODUCT_CONFIG.domain.stay;
  protected readonly text = HOTEL_TEXT;
  protected readonly booking = inject(RoomBookingService);
  protected readonly views = HotelView;
  protected readonly searchVariant = SearchPanelVariant.Rooms;
  protected readonly submitType = ButtonType.Submit;
  protected readonly primary = ButtonVariant.Primary;
  protected readonly secondary = ButtonVariant.Secondary;
  protected readonly hotelsLink = ['/', AppRoute.Hotels];
  protected readonly guestWords = GUEST_WORDS;
  protected readonly roomWords = ROOM_COUNT_WORDS;
  protected readonly roomsLimits = HOTEL_CONFIG.rooms;

  private readonly hotel = inject(HotelDetailsService).createHotelResource(this.hotelId);
  /** The hotel, once it has come: a failed request has none, and reading it would throw. */
  protected readonly details = computed(() =>
    this.hotel.hasValue() ? this.hotel.value() : undefined
  );
  protected readonly hotelView = computed(() => {
    if (this.hotel.isLoading()) return HotelView.Loading;
    const error = this.hotel.error();
    if (error) {
      return toAppError(error).status === HttpStatusCode.NotFound
        ? HotelView.NotFound
        : HotelView.Error;
    }
    return this.details() ? HotelView.Loaded : HotelView.Loading;
  });
  /** «Today» is the hotel's own day (BKG-INV-004): the calendar and the window check count it, as the server does. */
  private readonly today = computed(() => findZoneToday(this.now, this.details()?.timeZone));
  protected readonly bounds = computed(() => findStayBounds(this.today()));
  /** The category choice: «Усі категорії», then the categories of the hotel's own rooms. */
  protected readonly categoryOptions = computed(() => [
    { value: '', label: HOTEL_TEXT.allCategories },
    ...(this.details()?.categories ?? []).map(value => ({
      value,
      label: CATEGORY_TEXT[value],
    })),
  ]);

  /** What the URL asks. */
  protected readonly criteria = computed<RoomSearchCriteria>(() =>
    readRoomSearch(
      {
        [HotelQueryParam.CheckIn]: this.checkIn(),
        [HotelQueryParam.CheckOut]: this.checkOut(),
        [HotelQueryParam.Guests]: this.guests(),
        [HotelQueryParam.Rooms]: this.rooms(),
        [HotelQueryParam.Category]: this.category(),
      },
      this.roomsLimits
    )
  );
  private readonly stayError = computed(() => validateStay(this.criteria().stay, this.today()));
  private readonly guestsInvalid = computed(
    () =>
      this.criteria().guests < this.stayLimits.guestsMin ||
      this.criteria().guests > this.stayLimits.guestsMax
  );
  /** The rooms are asked once the hotel is known (its zone fixes the dates) and the search is valid: no request that can only be refused. */
  private readonly offers = inject(RoomsService).createRoomsResource(
    this.hotelId,
    computed(() =>
      this.details() && this.stayError() === null && !this.guestsInvalid()
        ? this.criteria()
        : undefined
    )
  );
  protected readonly roomList = computed(() =>
    this.offers.hasValue() ? this.offers.value() : undefined
  );
  private readonly failedFields = computed(() => {
    const error = this.offers.error();
    return error ? listFailedFields(toAppError(error).fieldErrors, ROOM_FIELD_BY_PARAM) : [];
  });

  /** The search's fields: a draft of the URL's search until «Знайти» is pressed. */
  private readonly applied = computed<RoomSearchFormModel>(() => ({
    ...this.criteria(),
    rooms: this.criteria().rooms ?? HOTEL_CONFIG.roomsNotChosen,
    category: this.criteria().category ?? '',
  }));
  protected readonly model = linkedSignal<RoomSearchFormModel>(() => this.applied());
  protected readonly searchForm = form(this.model, path => {
    min(path.rooms, HOTEL_CONFIG.roomsNotChosen, { message: HOTEL_TEXT.roomsInvalid });
    max(path.rooms, this.roomsLimits.max, { message: HOTEL_TEXT.roomsInvalid });
    validate(path.rooms, ({ value }) => {
      const refused = hasFailedField(this.failedFields(), RoomSearchField.Rooms, {
        draft: value(),
        applied: this.applied().rooms,
      });
      return refused ? { kind: RoomSearchField.Rooms, message: HOTEL_TEXT.roomsInvalid } : null;
    });
    validate(path.category, ({ value }) => {
      const refused = hasFailedField(this.failedFields(), RoomSearchField.Category, {
        draft: value(),
        applied: this.applied().category,
      });
      return refused
        ? { kind: RoomSearchField.Category, message: HOTEL_TEXT.categoryInvalid }
        : null;
    });
    applySearchRules(path, {
      today: () => this.today(),
      failed: () => this.failedFields(),
      applied: () => this.applied(),
    });
  });

  /** The dates are wrong, or the API named a field: the reasons show at the fields and nothing is listed. */
  private readonly hasReasons = computed(
    () => this.stayError() !== null || this.guestsInvalid() || this.failedFields().length > 0
  );
  protected readonly roomsView = computed(() => {
    if (!this.criteria().stay) return RoomsView.NoDates;
    if (this.hasReasons()) return RoomsView.Idle;
    if (this.offers.isLoading()) return RoomsView.Loading;
    if (this.offers.error()) return RoomsView.Error;
    const list = this.roomList();
    if (!list) return RoomsView.Loading;
    return list.items.length === 0 ? RoomsView.Empty : RoomsView.Loaded;
  });
  protected readonly searching = computed(() => this.roomsView() === RoomsView.Loading);
  protected readonly foundText = computed(() => {
    const total = this.roomList()?.total ?? 0;
    return HOTEL_TEXT.found(`${total} ${findPluralNoun(ROOM_OFFER_WORDS, total, this.locale)}`);
  });

  constructor() {
    // An address typed or shared, or a 422, is shown as the person's own: the reasons at the fields at once.
    effect(() => {
      if (this.hasReasons()) this.searchForm().markAsTouched();
    });
    // A room taken meanwhile, or booked just now, is no longer free: the rooms are searched again (AC-4).
    this.booking.onRoomsOutdated(() => this.retryRooms());
  }

  /** A room's card opens its dialog for the stay and guests it was found for. */
  protected openRoom(room: RoomOfferViewModel): void {
    const { stay, guests } = this.criteria();
    if (stay) this.booking.choose({ room, stay, guests });
  }

  /** «Забронювати»: a visitor who signs in comes back to this very address, with its stay and guests. */
  protected book(): void {
    this.booking.book(this.router.url);
  }

  protected retryHotel(): void {
    this.hotel.reload();
  }

  protected retryRooms(): void {
    this.offers.reload();
  }

  /** «Знайти»: a valid search goes to its address; an invalid one shows its reasons and sends nothing. */
  protected async search(): Promise<void> {
    await submit(this.searchForm, async () => {
      const { stay, guests, rooms, category } = this.model();
      this.show({
        stay,
        guests,
        rooms: rooms === HOTEL_CONFIG.roomsNotChosen ? null : rooms,
        category: toRoomCategory(category),
      });
      return undefined;
    });
  }

  /** Goes to the address of a search; the same address asks again instead. */
  private show(criteria: RoomSearchCriteria): void {
    showSearch(
      this.router,
      {
        commands: ['/', AppRoute.Hotels, this.hotelId()],
        current: buildRoomQuery(this.criteria()),
        next: buildRoomQuery(criteria),
      },
      () => this.offers.reload()
    );
  }
}
