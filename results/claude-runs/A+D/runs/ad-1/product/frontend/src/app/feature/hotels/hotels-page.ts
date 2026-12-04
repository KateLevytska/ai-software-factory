import { Component, computed, inject, input } from '@angular/core';
import { Router } from '@angular/router';
import { ButtonDirective } from 'primeng/button';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { AppRoute } from '@core/routing/app-route.enum';
import { BRAND_CONFIG } from '@core/config/brand.config';
import { AMENITY_LOOK, FactLook } from '@shared/models/hotel-facts.constants';
import { Amenity } from '@shared/api/generated/api-models';
import { PAGER_TEXT } from '@shared/models/stay-texts.constants';
import { CatalogService } from '@shared/services/catalog-service/catalog-service';
import { Icon } from '@shared/ui/icon/icon';
import { ListingCard } from '@shared/ui/listing-card/listing-card';
import { PageIntro } from '@shared/ui/page-intro/page-intro';
import { PagePager } from '@shared/ui/page-pager/page-pager';
import { PhotoBackdrop } from '@shared/ui/photo-backdrop/photo-backdrop';
import { ResultsToolbar } from '@shared/ui/results-toolbar/results-toolbar';
import { chooseLoadStatus } from '@shared/utils/choose-load-status.util';
import { formatPrice } from '@shared/utils/format-price.util';
import { listStars } from '@shared/utils/list-stars.util';
import { readResourceValue } from '@shared/utils/read-resource-value.util';
import { buildStayLimits } from '@shared/utils/build-stay-limits.util';
import { LoadStatus } from '@shared/models/load-status.enum';
import { HotelsFilters } from './components/hotels-filters/hotels-filters';
import { HotelsSearch } from './components/hotels-search/hotels-search';
import { HotelsFilterValue, HotelsSearchValue } from './models/hotels-params.model';
import { HOTELS_TEXT } from './models/hotels.constants';
import { buildHotelsQuery } from './utils/build-hotels-query.util';
import { decodeDestination } from './utils/decode-destination.util';
import { encodeDestination } from './utils/encode-destination.util';
import { QueryValue, readHotelsParams } from './utils/read-hotels-params.util';
import { buildRouteCommands } from '@core/routing/build-route-commands.util';

const toAmenityLook = (amenity: Amenity): FactLook => AMENITY_LOOK[amenity];

/**
 * The hotels list (pattern resource-catalog, DEF-UI-07, BKG-RES-002): the search, the filters, the
 * sort and the page live in the URL; only hotels that can be booked are listed, each with its price
 * from and a link to its page that keeps the stay and the guests.
 */
@Component({
  selector: 'ht-hotels-page',
  imports: [
    ButtonDirective,
    HotelsFilters,
    HotelsSearch,
    Icon,
    ListingCard,
    PageIntro,
    PagePager,
    PhotoBackdrop,
    ResultsToolbar,
  ],
  templateUrl: './hotels-page.html',
})
export class HotelsPage {
  private readonly catalog = inject(CatalogService);
  private readonly router = inject(Router);

  readonly city = input<QueryValue>();
  readonly hotelId = input<QueryValue>();
  readonly checkIn = input<QueryValue>();
  readonly checkOut = input<QueryValue>();
  readonly guests = input<QueryValue>();
  readonly priceMin = input<QueryValue>();
  readonly priceMax = input<QueryValue>();
  readonly amenities = input<QueryValue>();
  readonly sort = input<QueryValue>();
  readonly page = input<QueryValue>();

  protected readonly text = HOTELS_TEXT;
  protected readonly pagerText = PAGER_TEXT;
  protected readonly loadStatus = LoadStatus;
  protected readonly backdrop = BRAND_CONFIG.resourcePhotoSrc;
  protected readonly limits = buildStayLimits(new Date());
  protected readonly hotelLink = AppRoute.Hotels;
  protected readonly params = computed(() =>
    readHotelsParams({
      city: this.city(),
      hotelId: this.hotelId(),
      checkIn: this.checkIn(),
      checkOut: this.checkOut(),
      guests: this.guests(),
      priceMin: this.priceMin(),
      priceMax: this.priceMax(),
      amenities: this.amenities(),
      sort: this.sort(),
      page: this.page(),
    })
  );
  protected readonly hotels = this.catalog.readHotels(
    computed(() => buildHotelsQuery(this.params()))
  );
  protected readonly destinations = this.catalog.readDestinations();
  protected readonly destinationList = computed(() => readResourceValue(this.destinations));
  protected readonly search = computed<HotelsSearchValue>(() => {
    const params = this.params();
    return {
      destination: encodeDestination(params),
      checkIn: params.checkIn,
      checkOut: params.checkOut,
      guests: params.guests ?? PRODUCT_CONFIG.domain.stay.guestsMin,
    };
  });
  protected readonly filters = computed<HotelsFilterValue>(() => this.params());
  protected readonly filtered = computed(() => {
    const params = this.params();
    return Boolean(params.priceMin || params.priceMax || params.amenities.length);
  });
  private readonly answer = computed(() => readResourceValue(this.hotels));
  protected readonly status = computed(() =>
    chooseLoadStatus({
      loading: this.hotels.isLoading(),
      failed: Boolean(this.hotels.error()),
      empty: !this.answer()?.items.length,
    })
  );
  protected readonly found = computed(() => HOTELS_TEXT.found(this.answer()?.total ?? 0));
  protected readonly pageCount = computed(() =>
    Math.ceil((this.answer()?.total ?? 0) / PRODUCT_CONFIG.domain.pages.hotels)
  );
  protected readonly skeletons = Array.from({ length: 4 }, (_, index) => index);
  protected readonly cards = computed(() => {
    const params = this.params();
    const stayQuery = { checkIn: params.checkIn, checkOut: params.checkOut, guests: params.guests };
    return (this.answer()?.items ?? []).map(hotel => ({
      ...hotel,
      stayQuery,
      starList: listStars(hotel.stars),
      starsLabel: HOTELS_TEXT.stars(hotel.stars),
      scoreText: hotel.score === null ? null : HOTELS_TEXT.score(hotel.score),
      amenityLooks: hotel.amenities.map(toAmenityLook),
      price: HOTELS_TEXT.from(formatPrice(hotel.priceFrom, hotel.currency)),
    }));
  });

  protected searchHotels(search: HotelsSearchValue): void {
    this.navigate({
      ...decodeDestination(search.destination),
      checkIn: search.checkIn,
      checkOut: search.checkOut,
      guests: search.guests,
      page: undefined,
    });
  }

  protected filterHotels(filters: HotelsFilterValue): void {
    this.navigate({ ...filters, page: undefined });
  }

  /** Clears every condition of the search (DEF-UI-07: Reset). */
  protected resetSearch(): void {
    void this.router.navigate(buildRouteCommands(AppRoute.Hotels));
  }

  protected openPage(page: number): void {
    this.navigate({ page: page || undefined });
  }

  protected reload(): void {
    this.hotels.reload();
  }

  private navigate(changes: Readonly<Record<string, unknown>>): void {
    const { city, hotelId, ...kept } = changes;
    const destination = 'city' in changes || 'hotelId' in changes ? { city, hotelId } : {};
    void this.router.navigate(buildRouteCommands(AppRoute.Hotels), {
      queryParams: { ...destination, ...kept },
      queryParamsHandling: 'merge',
    });
  }
}
