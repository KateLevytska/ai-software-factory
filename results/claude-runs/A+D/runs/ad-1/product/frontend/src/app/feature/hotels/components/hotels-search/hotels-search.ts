import { Component, computed, input, linkedSignal, output } from '@angular/core';
import { FormField, form, submit } from '@angular/forms/signals';
import { ButtonDirective } from 'primeng/button';
import { Select } from 'primeng/select';
import { Destinations } from '@shared/api/generated/api-models';
import { StayRange } from '@shared/models/stay-range.model';
import { StayFields } from '@shared/ui/stay-fields/stay-fields';
import { Icon } from '@shared/ui/icon/icon';
import { SearchField } from '@shared/ui/search-field/search-field';
import { SearchPanel } from '@shared/ui/search-panel/search-panel';
import { HotelsSearchValue } from '../../models/hotels-params.model';
import { HOTELS_TEXT } from '../../models/hotels.constants';
import { StayLimits } from '@shared/models/stay-limits.model';

interface SearchModel {
  destination: string;
  stay: StayRange | null;
  guests: number;
}

/** The hotels' search (tpl-search-panel): a city or a hotel, the stay and the guests (BKG-RES-002). */
@Component({
  selector: 'ht-hotels-search',
  imports: [FormField, ButtonDirective, Select, Icon, SearchField, SearchPanel, StayFields],
  templateUrl: './hotels-search.html',
})
export class HotelsSearch {
  readonly destinations = input<Destinations | undefined>(undefined);
  readonly initial = input.required<HotelsSearchValue>();
  readonly busy = input(false);
  readonly limits = input.required<StayLimits>();
  readonly searched = output<HotelsSearchValue>();

  protected readonly text = HOTELS_TEXT;
  protected readonly options = computed(() => {
    const destinations = this.destinations();
    return [
      { label: HOTELS_TEXT.anyDestination, value: '' },
      ...(destinations?.cities ?? []).map(city => ({ label: city, value: `city:${city}` })),
      ...(destinations?.hotels ?? []).map(hotel => ({
        label: `${hotel.name} · ${hotel.city}`,
        value: `hotel:${hotel.id}`,
      })),
    ];
  });
  protected readonly model = linkedSignal<SearchModel>(() => {
    const initial = this.initial();
    const { checkIn, checkOut } = initial;
    return {
      destination: initial.destination,
      stay: checkIn && checkOut ? { checkIn, checkOut } : null,
      guests: initial.guests,
    };
  });
  protected readonly searchForm = form(this.model);

  protected async search(): Promise<void> {
    await submit(this.searchForm, async () => {
      const { destination, stay, guests } = this.model();
      this.searched.emit({ destination, checkIn: stay?.checkIn, checkOut: stay?.checkOut, guests });
      return undefined;
    });
  }
}
