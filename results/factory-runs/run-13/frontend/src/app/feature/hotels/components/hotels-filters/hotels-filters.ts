import { Component, computed, input, output } from '@angular/core';
import { ButtonVariant } from '@shared/models/button-variant.enum';
import type { PriceRange } from '@shared/models/price-range.model';
import { Button } from '@shared/ui/button/button';
import { FilterBar } from '@shared/ui/filter-bar/filter-bar';
import { MultiselectField } from '@shared/ui/multiselect-field/multiselect-field';
import { PriceFilter } from '@shared/ui/price-filter/price-filter';
import { AMENITY_OPTIONS, HOTELS_TEXT } from '../../models/hotels.constants';

/**
 * The filters of the hotels list: the price per night, the amenities and «Скинути», which is there
 * only while a filter is chosen. It shows what the page hands it and reports the person's choice;
 * the page changes the address. A price the API refused is drawn at its filter (FE-SPLIT-02).
 */
@Component({
  selector: 'ht-hotels-filters',
  imports: [Button, FilterBar, MultiselectField, PriceFilter],
  templateUrl: './hotels-filters.html',
  host: { class: 'contents' },
})
export class HotelsFilters {
  /** The price range now applied. */
  readonly price = input.required<PriceRange>();
  /** The chosen amenities, as the closed list's values. */
  readonly amenities = input.required<readonly string[]>();
  /** The API refused the applied price range. */
  readonly priceRefused = input(false);
  readonly priceApplied = output<PriceRange>();
  readonly amenitiesChanged = output<string[]>();
  /** «Скинути» was pressed: the page clears the whole search. */
  readonly resetRequested = output<void>();

  protected readonly text = HOTELS_TEXT;
  protected readonly amenityOptions = AMENITY_OPTIONS;
  protected readonly textVariant = ButtonVariant.Text;
  protected readonly amenityValues = computed(() => [...this.amenities()]);
  protected readonly hasFilters = computed(
    () => this.price().from !== null || this.price().to !== null || this.amenities().length > 0
  );
}
