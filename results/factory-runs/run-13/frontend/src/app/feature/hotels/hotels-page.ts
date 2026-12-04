import { Component, LOCALE_ID, computed, effect, inject, input, linkedSignal } from '@angular/core';
import { FormField, form, submit, validate } from '@angular/forms/signals';
import { Router } from '@angular/router';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { toAppError } from '@core/errors/to-app-error';
import { AppRoute } from '@core/routing/app-route.enum';
import { ButtonType } from '@shared/models/button-type.enum';
import { ButtonVariant } from '@shared/models/button-variant.enum';
import { GUEST_WORDS } from '@shared/models/guest-words.constants';
import { HOTEL_WORDS } from '@shared/models/hotel-words.constants';
import { PriceRange } from '@shared/models/price-range.model';
import { AmenityList } from '@shared/ui/amenity-list/amenity-list';
import { Button } from '@shared/ui/button/button';
import { DateRangeField } from '@shared/ui/date-range-field/date-range-field';
import { EmptyState } from '@shared/ui/empty-state/empty-state';
import { ErrorState } from '@shared/ui/error-state/error-state';
import { HotelCardView } from '@shared/ui/hotel-card/hotel-card';
import { HotelList } from '@shared/ui/hotel-list/hotel-list';
import { Icon } from '@shared/ui/icon/icon';
import { LinkButton } from '@shared/ui/link-button/link-button';
import { Pager } from '@shared/ui/pager/pager';
import { PhotoBackdrop } from '@shared/ui/photo-backdrop/photo-backdrop';
import { Score } from '@shared/ui/score/score';
import { SearchPanel } from '@shared/ui/search-panel/search-panel';
import { SelectField } from '@shared/ui/select-field/select-field';
import { SkeletonCard } from '@shared/ui/skeleton-card/skeleton-card';
import { StepperField } from '@shared/ui/stepper-field/stepper-field';
import { Stars } from '@shared/ui/stars/stars';
import { hasFailedField } from '@shared/utils/has-failed-field.util';
import { showSearch } from '@shared/utils/show-search.util';
import { listFailedFields } from '@shared/utils/list-failed-fields.util';
import { applySearchRules } from '@shared/validators/search-rules.validator';
import { SEARCH_FIELD_BY_PARAM } from './models/search-field.constants';
import { findPluralNoun } from '@shared/utils/find-plural-noun.util';
import { findStayBounds } from '@shared/utils/find-stay-bounds.util';
import { listRange } from '@shared/utils/list-range.util';
import { validateStay } from '@shared/utils/validate-stay.util';
import { HOTELS_CONFIG } from './hotels.config';
import { HotelsFilters } from './components/hotels-filters/hotels-filters';
import { HotelsView } from './models/hotels-view.enum';
import { HotelsQueryParam } from './models/hotels-query-param.enum';
import { EMPTY_SEARCH_CRITERIA } from './models/hotels-defaults.constants';
import { HOTELS_TEXT, SORT_OPTIONS } from './models/hotels.constants';
import type { HotelSearchCriteria, SearchFormModel } from './models/hotels.model';
import { SearchField } from './models/search-field.enum';
import { DestinationsService } from './services/destinations-service/destinations-service';
import { HotelsService } from './services/hotels-service/hotels-service';
import { buildHotelLinkQuery } from './utils/build-hotel-link-query.util';
import { buildSearchFormModel } from './utils/build-search-form-model.util';
import { buildSearchQuery } from './utils/build-search-query.util';
import { listAmenities } from './utils/list-amenities.util';
import { readDestinationValue } from './utils/read-destination-value.util';
import { readHotelSort } from './utils/read-hotel-sort.util';
import { readSearchCriteria } from './utils/read-search-criteria.util';

/**
 * The public list of hotels (`/hotels`, UC-2, BKG-RES-002): the search by destination, dates and
 * guests, the price and amenities filters, the sort and the pages. Everything chosen is in the URL —
 * the page reads it, so the same address shows the same list — and a change navigates to the new
 * one; the list is the API's answer for what the URL says. Dates outside the booking window send
 * nothing; a 422 shows at its field.
 */
@Component({
  selector: 'ht-hotels-page',
  imports: [
    AmenityList,
    Button,
    DateRangeField,
    EmptyState,
    ErrorState,
    FormField,
    HotelCardView,
    HotelList,
    HotelsFilters,
    Icon,
    LinkButton,
    Pager,
    PhotoBackdrop,
    Score,
    SearchPanel,
    SelectField,
    SkeletonCard,
    Stars,
    StepperField,
  ],
  templateUrl: './hotels-page.html',
  host: { class: 'flex flex-1 flex-col' },
})
export class HotelsPage {
  /** The search, as the URL's query hands it over (`withComponentInputBinding`). */
  readonly city = input<string>();
  readonly hotelId = input<string>();
  readonly checkIn = input<string>();
  readonly checkOut = input<string>();
  readonly guests = input<string>();
  readonly priceFrom = input<string>();
  readonly priceTo = input<string>();
  readonly amenities = input<string | string[]>();
  readonly sort = input<string>();
  readonly page = input<string>();

  private readonly router = inject(Router);
  private readonly locale = inject(LOCALE_ID);
  private readonly today = new Date();
  protected readonly text = HOTELS_TEXT;
  protected readonly views = HotelsView;
  protected readonly submitType = ButtonType.Submit;
  protected readonly secondary = ButtonVariant.Secondary;
  protected readonly sortOptions = SORT_OPTIONS;
  protected readonly guestWords = GUEST_WORDS;
  protected readonly stayLimits = PRODUCT_CONFIG.domain.stay;
  protected readonly bounds = findStayBounds(this.today);
  protected readonly skeletons = listRange(1, HOTELS_CONFIG.skeletonCount);

  /** What the URL asks. */
  protected readonly criteria = computed<HotelSearchCriteria>(() =>
    readSearchCriteria({
      [HotelsQueryParam.City]: this.city(),
      [HotelsQueryParam.HotelId]: this.hotelId(),
      [HotelsQueryParam.CheckIn]: this.checkIn(),
      [HotelsQueryParam.CheckOut]: this.checkOut(),
      [HotelsQueryParam.Guests]: this.guests(),
      [HotelsQueryParam.PriceFrom]: this.priceFrom(),
      [HotelsQueryParam.PriceTo]: this.priceTo(),
      [HotelsQueryParam.Amenities]: this.amenities(),
      [HotelsQueryParam.Sort]: this.sort(),
      [HotelsQueryParam.Page]: this.page(),
    })
  );
  private readonly stayError = computed(() => validateStay(this.criteria().stay, this.today));
  private readonly hotels = inject(HotelsService).searchResource(
    computed(() => (this.stayError() === null ? this.criteria() : undefined))
  );
  private readonly destinations = inject(DestinationsService).listResource();
  /** The choices, once the list has come; a failed request has none, and reading it would throw. */
  protected readonly destinationOptions = computed(() =>
    this.destinations.hasValue() ? this.destinations.value() : []
  );
  /** Says why the destination offers nothing, when the list could not be loaded (FE-ERR-02). */
  protected readonly destinationHint = computed(() =>
    this.destinations.error() ? HOTELS_TEXT.destinationsFailed : undefined
  );
  private readonly failedFields = computed(() => {
    const error = this.hotels.error();
    return error ? listFailedFields(toAppError(error).fieldErrors, SEARCH_FIELD_BY_PARAM) : [];
  });
  /** The API refused a field of the search panel: nothing is shown but the panel, to fix it. */
  private readonly searchFieldsFailed = computed(() =>
    this.failedFields().some(field => field !== SearchField.Price)
  );
  /** The API refused the price range: the filters stay, with the reason at the price. */
  protected readonly priceRefused = computed(() => this.failedFields().includes(SearchField.Price));

  /** The search panel's fields: a draft of the URL's search until «Знайти» is pressed. */
  private readonly applied = computed(() => buildSearchFormModel(this.criteria()));
  protected readonly model = linkedSignal<SearchFormModel>(() => this.applied());
  protected readonly searchForm = form(this.model, path => {
    applySearchRules(path, {
      today: () => this.today,
      failed: () => this.failedFields(),
      applied: () => this.applied(),
    });
    validate(path.destination, ({ value }) =>
      this.hasFailed(SearchField.Destination, value(), this.applied().destination)
        ? { kind: SearchField.Destination, message: HOTELS_TEXT.destinationInvalid }
        : null
    );
  });

  protected readonly view = computed(() => {
    if (this.stayError() !== null || this.searchFieldsFailed()) return HotelsView.Idle;
    if (this.priceRefused()) return HotelsView.Refused;
    if (this.hotels.isLoading()) return HotelsView.Loading;
    if (this.hotels.error()) return HotelsView.Error;
    const list = this.list();
    if (!list) return HotelsView.Loading;
    return list.items.length === 0 ? HotelsView.Empty : HotelsView.Loaded;
  });
  /** The answer, once there is one: a failed request has none, and reading it would throw. */
  protected readonly list = computed(() =>
    this.hotels.hasValue() ? this.hotels.value() : undefined
  );
  protected readonly searching = computed(() => this.view() === HotelsView.Loading);
  protected readonly foundText = computed(() => {
    const total = this.list()?.total;
    const counted = this.view() === HotelsView.Loaded || this.view() === HotelsView.Empty;
    if (total === undefined || !counted) return '';
    return HOTELS_TEXT.found(`${total} ${findPluralNoun(HOTEL_WORDS, total, this.locale)}`);
  });
  protected readonly priceRange = computed<PriceRange>(() => ({
    from: this.criteria().priceFrom,
    to: this.criteria().priceTo,
  }));
  /** What a hotel's page takes from the search: the dates and the guests. */
  protected readonly linkQuery = computed(() => buildHotelLinkQuery(this.criteria()));

  constructor() {
    // An address typed or shared, or a 422, is shown as the person's own: the reasons at the fields at once.
    effect(() => {
      if (this.stayError() !== null || this.failedFields().length > 0)
        this.searchForm().markAsTouched();
    });
  }

  /** «Знайти»: a valid search goes to its address; an invalid one shows its reasons and sends nothing. */
  protected async search(): Promise<void> {
    await submit(this.searchForm, async () => {
      const { destination, stay, guests } = this.model();
      this.show({
        ...this.criteria(),
        ...readDestinationValue(destination),
        stay,
        guests,
        page: 1,
      });
      return undefined;
    });
  }

  protected applyPrice(range: PriceRange): void {
    this.show({ ...this.criteria(), priceFrom: range.from, priceTo: range.to, page: 1 });
  }

  protected applyAmenities(values: readonly string[]): void {
    this.show({ ...this.criteria(), amenities: listAmenities(values), page: 1 });
  }

  protected applySort(value: string | null): void {
    this.show({ ...this.criteria(), sort: readHotelSort(value), page: 1 });
  }

  protected openPage(page: number): void {
    this.show({ ...this.criteria(), page });
  }

  /** Clears the destination, dates, guests, price and amenities; the sort stays. */
  protected reset(): void {
    this.show({ ...EMPTY_SEARCH_CRITERIA, sort: this.criteria().sort });
  }

  protected retry(): void {
    this.hotels.reload();
  }

  /** The API refused this field for the value it still holds: the reason stays until the value changes (FE-ERR-03). */
  private hasFailed(field: SearchField, draft: unknown, applied: unknown): boolean {
    return hasFailedField(this.failedFields(), field, { draft, applied });
  }

  /** Goes to the address of a search; the same address asks again instead. */
  private show(criteria: HotelSearchCriteria): void {
    showSearch(
      this.router,
      {
        commands: ['/', AppRoute.Hotels],
        current: buildSearchQuery(this.criteria()),
        next: buildSearchQuery(criteria),
      },
      () => this.hotels.reload()
    );
  }
}
