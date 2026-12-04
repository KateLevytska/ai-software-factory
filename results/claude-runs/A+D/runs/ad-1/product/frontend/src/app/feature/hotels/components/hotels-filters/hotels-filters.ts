import { Component, computed, input, linkedSignal, output } from '@angular/core';
import { FormField, form, validate } from '@angular/forms/signals';
import { ButtonDirective } from 'primeng/button';
import { InputNumber } from 'primeng/inputnumber';
import { MultiSelect } from 'primeng/multiselect';
import { Select } from 'primeng/select';
import { Amenity, HotelSort } from '@shared/api/generated/api-models';
import { AMENITY_LOOK } from '@shared/models/hotel-facts.constants';
import { HotelsFilterValue } from '../../models/hotels-params.model';
import { HOTELS_TEXT, SORT_OPTIONS } from '../../models/hotels.constants';

interface FiltersModel {
  priceMin: number | null;
  priceMax: number | null;
  amenities: string[];
  sort: HotelSort;
}

const toPrice = (value: number | null): string | undefined =>
  value === null ? undefined : String(value);
const fromPrice = (value: string | undefined): number | null => (value ? Number(value) : null);

/**
 * The list's sort and filters (BKG-RES-002): the price per night from–to (kept while its range is
 * wrong, then explained), the amenities, all of them chosen; no stars filter (the owner's decision).
 */
@Component({
  selector: 'ht-hotels-filters',
  imports: [FormField, ButtonDirective, InputNumber, MultiSelect, Select],
  templateUrl: './hotels-filters.html',
})
export class HotelsFilters {
  readonly filters = input.required<HotelsFilterValue>();
  /** A filter is chosen: Reset is shown. */
  readonly filtered = input(false);
  readonly changed = output<HotelsFilterValue>();
  readonly cleared = output<void>();

  protected readonly text = HOTELS_TEXT;
  protected readonly sortOptions = [...SORT_OPTIONS];
  protected readonly amenityOptions = Object.values(Amenity).map(amenity => ({
    label: AMENITY_LOOK[amenity].label,
    value: amenity,
  }));
  protected readonly model = linkedSignal<FiltersModel>(() => {
    const filters = this.filters();
    return {
      priceMin: fromPrice(filters.priceMin),
      priceMax: fromPrice(filters.priceMax),
      amenities: [...filters.amenities],
      sort: filters.sort,
    };
  });
  protected readonly filtersForm = form(this.model, fields => {
    validate(fields.priceMax, ({ value, valueOf }) => {
      const min = valueOf(fields.priceMin);
      const max = value();
      return min !== null && max !== null && min > max
        ? { kind: 'priceRange', message: HOTELS_TEXT.priceRange }
        : undefined;
    });
  });
  protected readonly rangeError = computed(
    () => this.filtersForm.priceMax().errors()[0]?.message ?? null
  );

  /** Applies the filters once they are valid. */
  protected apply(): void {
    if (this.filtersForm().invalid()) return;
    const { priceMin, priceMax, amenities, sort } = this.model();
    this.changed.emit({
      priceMin: toPrice(priceMin),
      priceMax: toPrice(priceMax),
      amenities,
      sort,
    });
  }
}
