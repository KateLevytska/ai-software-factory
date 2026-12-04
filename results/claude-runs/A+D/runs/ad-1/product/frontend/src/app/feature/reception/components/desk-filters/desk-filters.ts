import { Component, computed, input, linkedSignal, output } from '@angular/core';
import { FormField, form, submit } from '@angular/forms/signals';
import { ButtonDirective } from 'primeng/button';
import { MultiSelect } from 'primeng/multiselect';
import { Select } from 'primeng/select';
import { BookingStatus, DeskRoom, HotelRef } from '@shared/api/generated/api-models';
import { BOOKING_STATUS_LOOK } from '@shared/models/booking-status.constants';
import { StayRange } from '@shared/models/stay-range.model';
import { STAY_FIELD_TEXT } from '@shared/models/stay-texts.constants';
import { DateRangeField } from '@shared/ui/date-range-field/date-range-field';
import { FilterBar } from '@shared/ui/filter-bar/filter-bar';
import { Icon } from '@shared/ui/icon/icon';
import { SearchField } from '@shared/ui/search-field/search-field';
import { DeskFilterValue, NO_DESK_FILTER } from '../../models/desk-filter.model';
import { DESK_FILTER_TEXT } from '../../models/reception.constants';

interface FilterModel {
  period: StayRange | null;
  hotelId: string;
  roomId: string;
  statuses: BookingStatus[];
  query: string;
}

const STATUS_OPTIONS = Object.values(BookingStatus).map(status => ({
  label: BOOKING_STATUS_LOOK[status].label,
  value: status,
}));

/**
 * The front desk's filter (pattern staff-desk, BKG-DESK-001): a period — past days allowed,
 * nothing chosen at first, so every booking shows —, the hotel for one who serves several, the
 * room, the states and a guest's name or phone; Find applies them, Reset clears them.
 */
@Component({
  selector: 'ht-desk-filters',
  imports: [
    FormField,
    ButtonDirective,
    MultiSelect,
    Select,
    DateRangeField,
    FilterBar,
    Icon,
    SearchField,
  ],
  template: `
    <form novalidate (submit)="$event.preventDefault(); apply()">
      <ht-filter-bar>
        <ht-date-range-field
          class="lg:w-80"
          [formField]="filterForm.period"
          [texts]="stayText"
          [longestNights]="null"
        />
        @if (severalHotels()) {
          <ht-search-field [label]="text.hotel" fieldId="desk-hotel">
            <ht-icon fieldIcon name="building" />
            <p-select
              inputId="desk-hotel"
              class="w-full"
              [formField]="filterForm.hotelId"
              [options]="hotelOptions()"
              optionLabel="label"
              optionValue="value"
              [ariaLabel]="text.hotel"
              [pt]="borderless"
            />
          </ht-search-field>
        }
        <ht-search-field [label]="text.room" fieldId="desk-room">
          <ht-icon fieldIcon name="home" />
          <p-select
            inputId="desk-room"
            class="w-full"
            [formField]="filterForm.roomId"
            [options]="roomOptions()"
            optionLabel="label"
            optionValue="value"
            [filter]="true"
            [ariaLabel]="text.room"
            [pt]="borderless"
          />
        </ht-search-field>
        <ht-search-field [label]="text.states" fieldId="desk-states">
          <ht-icon fieldIcon name="filter" />
          <p-multiselect
            inputId="desk-states"
            class="w-full"
            [formField]="filterForm.statuses"
            [options]="statusOptions"
            optionLabel="label"
            optionValue="value"
            [placeholder]="text.states"
            [ariaLabel]="text.states"
            [pt]="borderless"
          />
        </ht-search-field>
        <ht-search-field [label]="text.search" fieldId="desk-query">
          <ht-icon fieldIcon name="search" />
          <input
            id="desk-query"
            type="search"
            class="w-full min-w-0 bg-transparent outline-none placeholder:text-text-secondary"
            [formField]="filterForm.query"
            [placeholder]="text.search"
          />
        </ht-search-field>
        <div filterAction class="flex flex-col gap-2 sm:flex-row">
          <button pButton type="submit" class="w-full lg:w-auto">{{ text.find }}</button>
          @if (filtered()) {
            <button pButton type="button" [text]="true" (click)="reset()">{{ text.reset }}</button>
          }
        </div>
      </ht-filter-bar>
    </form>
  `,
})
export class DeskFilters {
  readonly value = input.required<DeskFilterValue>();
  readonly hotels = input<readonly HotelRef[]>([]);
  readonly rooms = input<readonly DeskRoom[]>([]);
  readonly changed = output<DeskFilterValue>();

  protected readonly text = DESK_FILTER_TEXT;
  protected readonly stayText = STAY_FIELD_TEXT;
  protected readonly statusOptions = STATUS_OPTIONS;
  protected readonly borderless = { root: { class: 'w-full border-0 shadow-none' } };
  protected readonly model = linkedSignal<FilterModel>(() => {
    const value = this.value();
    return { ...value, statuses: [...value.statuses] };
  });
  protected readonly filterForm = form(this.model);
  protected readonly severalHotels = computed(() => this.hotels().length > 1);
  protected readonly filtered = computed(() => {
    const { period, hotelId, roomId, statuses, query } = this.value();
    return Boolean(period || hotelId || roomId || statuses.length || query);
  });
  protected readonly hotelOptions = computed(() => [
    { label: DESK_FILTER_TEXT.anyHotel, value: '' },
    ...this.hotels().map(hotel => ({ label: hotel.name, value: hotel.id })),
  ]);
  protected readonly roomOptions = computed(() => {
    const hotelId = this.model().hotelId;
    const several = this.severalHotels();
    const names = new Map(this.hotels().map(hotel => [hotel.id, hotel.name]));
    return [
      { label: DESK_FILTER_TEXT.anyRoom, value: '' },
      ...this.rooms()
        .filter(room => !hotelId || room.hotelId === hotelId)
        .map(room => ({
          label: several ? `${room.name} · ${names.get(room.hotelId) ?? ''}` : room.name,
          value: room.id,
        })),
    ];
  });

  protected async apply(): Promise<void> {
    await submit(this.filterForm, async () => {
      const value = this.model();
      const roomKept = this.roomOptions().some(option => option.value === value.roomId);
      this.changed.emit({
        ...value,
        roomId: roomKept ? value.roomId : '',
        query: value.query.trim(),
      });
      return undefined;
    });
  }

  protected reset(): void {
    this.changed.emit(NO_DESK_FILTER);
  }
}
