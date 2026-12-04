import { Component, computed, inject, input, signal } from '@angular/core';
import { HttpStatusCode } from '@angular/common/http';
import { Router, RouterLink } from '@angular/router';
import { ButtonDirective } from 'primeng/button';
import { Dialog } from 'primeng/dialog';
import { BRAND_CONFIG } from '@core/config/brand.config';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { RequestState } from '@core/errors/request-state';
import { SessionService } from '@core/auth/session-service/session-service';
import { UserRole } from '@core/auth/user-role.enum';
import { RuleId } from '@core/config/rule-id.enum';
import { AppRoute } from '@core/routing/app-route.enum';
import { buildRouteUrl } from '@core/routing/build-route-url.util';
import { AMENITY_LOOK } from '@shared/models/hotel-facts.constants';
import { LoadStatus } from '@shared/models/load-status.enum';
import { BookingService } from '@shared/services/booking-service/booking-service';
import { CatalogService } from '@shared/services/catalog-service/catalog-service';
import { ToastService } from '@shared/services/toast-service/toast-service';
import { DetailHeader } from '@shared/ui/detail-header/detail-header';
import { FeatureTile } from '@shared/ui/feature-tile/feature-tile';
import { Icon } from '@shared/ui/icon/icon';
import { PhotoBackdrop } from '@shared/ui/photo-backdrop/photo-backdrop';
import { PhotoGallery } from '@shared/ui/photo-gallery/photo-gallery';
import { Preloader } from '@shared/ui/preloader/preloader';
import { buildStayLimits } from '@shared/utils/build-stay-limits.util';
import { chooseLoadStatus } from '@shared/utils/choose-load-status.util';
import { readResourceValue } from '@shared/utils/read-resource-value.util';
import { HotelPlaceCard } from './components/hotel-place-card/hotel-place-card';
import { RoomDialog } from './components/room-dialog/room-dialog';
import { RoomOfferCard } from './components/room-offer-card/room-offer-card';
import { RoomSearch } from './components/room-search/room-search';
import { HOTEL_DETAILS_TEXT } from './models/hotel-details.constants';
import { OfferView } from './models/offer-view.model';
import { RoomQuery } from './models/room-query.model';
import { toOfferView } from './utils/to-offer-view.util';
import { buildRouteCommands } from '@core/routing/build-route-commands.util';

/**
 * A hotel's page (pattern resource-details, DEF-UI-06, BKG-RES-001): its photos, about, amenities,
 * score and map; the search of its free rooms kept in the URL; a room's details and the booking.
 * A visitor who books signs in first and comes back to the same hotel and stay.
 */
@Component({
  selector: 'ht-hotel-details-page',
  imports: [
    RouterLink,
    ButtonDirective,
    Dialog,
    DetailHeader,
    FeatureTile,
    HotelPlaceCard,
    Icon,
    PhotoBackdrop,
    PhotoGallery,
    Preloader,
    RoomDialog,
    RoomOfferCard,
    RoomSearch,
  ],
  templateUrl: './hotel-details-page.html',
})
export class HotelDetailsPage {
  private readonly catalog = inject(CatalogService);
  private readonly bookings = inject(BookingService);
  private readonly session = inject(SessionService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);

  readonly id = input.required<string>();
  readonly checkIn = input<string>();
  readonly checkOut = input<string>();
  readonly guests = input<string>();
  readonly rooms = input<string>();
  readonly category = input<string>();

  protected readonly text = HOTEL_DETAILS_TEXT;
  protected readonly loadStatus = LoadStatus;
  protected readonly backdrop = BRAND_CONFIG.resourcePhotoSrc;
  protected readonly limits = buildStayLimits(new Date());
  protected readonly hotel = this.catalog.readHotel(this.id);
  protected readonly details = computed(() => readResourceValue(this.hotel));
  protected readonly query = computed<RoomQuery>(() => ({
    checkIn: this.checkIn(),
    checkOut: this.checkOut(),
    guests: Number(this.guests()) || PRODUCT_CONFIG.domain.stay.guestsMin,
    rooms: this.rooms(),
    category: this.category(),
  }));
  protected readonly offers = this.catalog.readOffers(
    computed(() => {
      const { checkIn, checkOut, guests, rooms, category } = this.query();
      return checkIn && checkOut
        ? { hotelId: this.id(), query: { checkIn, checkOut, guests, rooms, category } }
        : undefined;
    })
  );
  private readonly answer = computed(() => readResourceValue(this.offers));
  protected readonly offerViews = computed(() => (this.answer()?.items ?? []).map(toOfferView));
  protected readonly categories = computed(() => this.answer()?.categories ?? []);
  protected readonly offersStatus = computed(() =>
    chooseLoadStatus({
      loading: this.offers.isLoading(),
      failed: Boolean(this.offers.error()),
      empty: !this.offerViews().length,
    })
  );
  protected readonly crumbs = computed(() => [
    { label: HOTEL_DETAILS_TEXT.hotels, link: buildRouteUrl(AppRoute.Hotels) },
    { label: this.details()?.name ?? '' },
  ]);
  protected readonly amenities = computed(() =>
    (this.details()?.amenities ?? []).map(amenity => AMENITY_LOOK[amenity])
  );
  protected readonly place = computed(() => {
    const details = this.details();
    return details?.latitude != null && details.longitude != null
      ? { latitude: details.latitude, longitude: details.longitude }
      : null;
  });
  protected readonly chosen = signal<OfferView | null>(null);
  protected readonly dialogOpen = signal(false);
  protected readonly signInOpen = signal(false);
  protected readonly booked = signal(false);
  protected readonly request = new RequestState();
  protected readonly signedIn = computed(() => this.session.isSignedIn());
  protected readonly canBook = computed(() => this.session.hasRole(UserRole.Customer));
  protected readonly needsPhone = computed(() => !this.session.user()?.phone);
  protected readonly returnQuery = computed(() => ({ returnUrl: this.router.url }));
  protected readonly homeLink = ['/'];
  protected readonly loginLink = buildRouteCommands(AppRoute.Login);
  protected readonly registerLink = buildRouteCommands(AppRoute.Register);

  protected searchRooms(query: RoomQuery): void {
    void this.router.navigate(buildRouteCommands(AppRoute.Hotels, this.id()), {
      queryParams: { ...query },
    });
  }

  protected openOffer(offer: OfferView): void {
    this.chosen.set(offer);
    this.booked.set(false);
    this.dialogOpen.set(true);
  }

  /** A visitor's Book: the room's dialog gives way to the sign-in's (BKG-RES-001). */
  protected askToSignIn(): void {
    this.dialogOpen.set(false);
    this.signInOpen.set(true);
  }

  protected book(phone: string | undefined): void {
    const offer = this.chosen();
    if (!offer) return;
    const { checkIn = '', checkOut = '', guests } = this.query();
    this.request.run(
      this.bookings.book({ roomId: offer.roomId, checkIn, checkOut, guests, phone }),
      {
        texts: {
          fallback: HOTEL_DETAILS_TEXT.bookFailed,
          byRule: { [RuleId.BkgInv001]: HOTEL_DETAILS_TEXT.taken },
          byStatus: { [HttpStatusCode.Conflict]: HOTEL_DETAILS_TEXT.taken },
        },
        done: () => {
          this.booked.set(true);
          this.toast.showSuccess(HOTEL_DETAILS_TEXT.booked);
          if (phone) this.updatePhone(phone);
          this.offers.reload();
        },
      }
    );
  }

  protected reloadOffers(): void {
    this.offers.reload();
  }

  private updatePhone(phone: string): void {
    const user = this.session.user();
    if (user) this.session.updateUser({ ...user, phone });
  }
}
