import { Component, computed, input, linkedSignal, output } from '@angular/core';
import { FormField, form, required, submit } from '@angular/forms/signals';
import { ButtonDirective } from 'primeng/button';
import { Select } from 'primeng/select';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { StayRange } from '@shared/models/stay-range.model';
import { STAY_FIELD_TEXT } from '@shared/models/stay-texts.constants';
import { StayFields } from '@shared/ui/stay-fields/stay-fields';
import { HOTEL_DETAILS_TEXT } from '../../models/hotel-details.constants';
import { RoomQuery } from '../../models/room-query.model';
import { StayLimits } from '@shared/models/stay-limits.model';

interface RoomSearchModel {
  stay: StayRange | null;
  guests: number;
  rooms: string;
  category: string;
}

/** The hotel's search of its free rooms: the stay, the guests, the rooms and the category (BKG-RES-001). */
@Component({
  selector: 'ht-room-search',
  imports: [FormField, ButtonDirective, Select, StayFields],
  templateUrl: './room-search.html',
})
export class RoomSearch {
  readonly initial = input.required<RoomQuery>();
  readonly categories = input<readonly string[]>([]);
  readonly limits = input.required<StayLimits>();
  readonly busy = input(false);
  readonly searched = output<RoomQuery>();

  protected readonly text = HOTEL_DETAILS_TEXT;
  protected readonly roomOptions = [
    { label: HOTEL_DETAILS_TEXT.anyRoomCount, value: '' },
    ...PRODUCT_CONFIG.domain.stay.roomsBuckets.map((bucket, index) => ({
      label: bucket,
      value: String(index + 1),
    })),
  ];
  protected readonly categoryOptions = computed(() => [
    { label: HOTEL_DETAILS_TEXT.anyCategory, value: '' },
    ...this.categories().map(category => ({ label: category, value: category })),
  ]);
  protected readonly model = linkedSignal<RoomSearchModel>(() => {
    const { checkIn, checkOut, guests, rooms, category } = this.initial();
    return {
      stay: checkIn && checkOut ? { checkIn, checkOut } : null,
      guests,
      rooms: rooms ?? '',
      category: category ?? '',
    };
  });
  protected readonly searchForm = form(this.model, fields => {
    required(fields.stay, { message: STAY_FIELD_TEXT.pickBoth });
  });

  protected async search(): Promise<void> {
    await submit(this.searchForm, async () => {
      const { stay, guests, rooms, category } = this.model();
      this.searched.emit({
        checkIn: stay?.checkIn,
        checkOut: stay?.checkOut,
        guests,
        rooms: rooms || undefined,
        category: category || undefined,
      });
      return undefined;
    });
  }
}
