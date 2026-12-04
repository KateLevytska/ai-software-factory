import { Component, LOCALE_ID, computed, inject, signal } from '@angular/core';
import { Button } from 'primeng/button';
import { countNights } from '@shared/utils/count-nights.util';
import { formatPrice } from '@shared/utils/format-price.util';
import { RoomOfferFilter } from './components/room-offer-filter/room-offer-filter';
import { RoomOfferList } from './components/room-offer-list/room-offer-list';
import { RoomOfferFilterValue, RoomOfferItem } from './models/room-offer-list.model';
import { RoomOffersViewModel } from './models/room-offers.model';
import { STAY_SEARCH_TEXT } from './models/stay-search.constants';
import { RoomOffersService } from './services/room-offers-service/room-offers-service';

/** Availability search for a stay (booking-availability-search, scenario S-01). */
@Component({
  selector: 'acme-stay-search-page',
  imports: [RoomOfferFilter, RoomOfferList, Button],
  templateUrl: './stay-search-page.html',
})
export class StaySearchPage {
  private readonly offersService = inject(RoomOffersService);
  private readonly locale = inject(LOCALE_ID);

  protected readonly text = STAY_SEARCH_TEXT;
  protected readonly filter = signal<RoomOfferFilterValue | undefined>(undefined);
  private readonly query = computed(() => {
    const stay = this.filter();
    return stay
      ? { checkIn: stay.checkIn, checkOut: stay.checkOut, guests: String(stay.guests) }
      : undefined;
  });
  protected readonly offers = this.offersService.listResource(this.query);
  protected readonly items = computed<RoomOfferItem[]>(() => {
    const stay = this.filter();
    const nights = stay ? countNights(stay.checkIn, stay.checkOut) : 0;
    return (this.offers.value() ?? []).map(offer => toItem(offer, { nights, locale: this.locale }));
  });
}

/** What a card shows of an offer: the price per night and for the stay, in the product's currency. */
function toItem(
  offer: RoomOffersViewModel,
  stay: { readonly nights: number; readonly locale: string }
): RoomOfferItem {
  const showPrice = (amount: number): string => formatPrice(amount, offer.currency, stay.locale);
  return {
    id: offer.id,
    title: offer.roomType,
    subtitle: STAY_SEARCH_TEXT.offerSummary({
      capacity: offer.capacity,
      perNight: showPrice(offer.pricePerNight),
      forStay: showPrice(offer.pricePerNight * stay.nights),
      nights: stay.nights,
    }),
  };
}
