import { Service, computed, inject, signal } from '@angular/core';
import { Observable } from 'rxjs';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import {
  Booking,
  BookingTab,
  Review,
  ReviewInput,
  StayInput,
} from '@shared/api/generated/api-models';
import { ChoiceOption, StayChangeQuery } from '@shared/models/stay-change.model';
import {
  BookingService,
  ChangeOptionsQuery,
} from '@shared/services/booking-service/booking-service';
import { CatalogService } from '@shared/services/catalog-service/catalog-service';
import { toRoomChoice } from '@shared/utils/to-room-choice.util';
import { readResourceValue } from '@shared/utils/read-resource-value.util';

/**
 * The customer's bookings on the profile page (BKG-LC-001/002, BKG-REV-001): a tab and a page of
 * them, the choices of a change's steps (its own nights free) and the actions on one booking.
 * Provided by the page, so its reads live as long as the page.
 */
@Service()
export class MyBookingsService {
  private readonly bookings = inject(BookingService);
  private readonly catalog = inject(CatalogService);
  private readonly changeQuery = signal<ChangeOptionsQuery | undefined>(undefined);

  private readonly chosenTab = signal(BookingTab.Upcoming);
  readonly tab = this.chosenTab.asReadonly();
  readonly list = this.bookings.readBookings(
    computed(() => ({
      tab: this.chosenTab(),
      page: 0,
      size: PRODUCT_CONFIG.domain.pages.hotels,
    }))
  );
  readonly items = computed(() => readResourceValue(this.list)?.items ?? []);
  readonly total = computed(() => readResourceValue(this.list)?.total ?? 0);

  private readonly destinations = this.catalog.readDestinations();
  private readonly hotelOptions = this.bookings.readHotelOptions(this.changeQuery);
  private readonly roomOptions = this.bookings.readRoomOptions(this.changeQuery);

  readonly cityChoices = computed<ChoiceOption[]>(() =>
    (readResourceValue(this.destinations)?.cities ?? []).map(city => ({ label: city, value: city }))
  );
  readonly hotelChoices = computed<ChoiceOption[]>(() =>
    (readResourceValue(this.hotelOptions)?.items ?? []).map(hotel => ({
      label: hotel.name,
      value: hotel.id,
    }))
  );
  readonly roomChoices = computed<ChoiceOption[]>(() =>
    (readResourceValue(this.roomOptions)?.items ?? []).map(toRoomChoice)
  );

  chooseTab(tab: BookingTab): void {
    this.chosenTab.set(tab);
  }

  /** The change form's answers so far: the next step's choices are read for them. */
  askChoices(bookingId: string, query: StayChangeQuery | undefined): void {
    this.changeQuery.set(query && { bookingId, ...query });
  }

  read(id: string): Observable<Booking> {
    return this.bookings.read(id);
  }

  change(id: string, input: StayInput): Observable<Booking> {
    return this.bookings.change(id, input);
  }

  cancel(id: string): Observable<Booking> {
    return this.bookings.cancel(id);
  }

  review(id: string, input: ReviewInput): Observable<Review> {
    return this.bookings.review(id, input);
  }

  reload(): void {
    this.list.reload();
  }
}
