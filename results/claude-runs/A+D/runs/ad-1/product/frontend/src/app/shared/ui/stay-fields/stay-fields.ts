import { Component, input } from '@angular/core';
import { FieldTree, FormField } from '@angular/forms/signals';
import { StayRange } from '@shared/models/stay-range.model';
import { STAY_FIELD_TEXT } from '@shared/models/stay-texts.constants';
import { COMMON_TEXT } from '@shared/models/field-texts.constants';
import { DateRangeField } from '@shared/ui/date-range-field/date-range-field';
import { GuestsStepper } from '@shared/ui/guests-stepper/guests-stepper';
import { StayLimits } from '@shared/models/stay-limits.model';

/**
 * The stay and the party of a search, the same on every search (DEF-UI-06: the hotel page's fields
 * are the list's): the dates in one range calendar within the booking window and the guests.
 */
@Component({
  selector: 'ht-stay-fields',
  imports: [FormField, DateRangeField, GuestsStepper],
  template: `
    <ht-date-range-field
      class="lg:w-96"
      [formField]="stay()"
      [texts]="stayText"
      [minDate]="limits().minDate"
      [maxDate]="limits().maxDate"
    />
    <ht-guests-stepper class="lg:w-52" [formField]="guests()" [label]="guestsLabel" />
  `,
  host: { class: 'contents' },
})
export class StayFields {
  readonly stay = input.required<FieldTree<StayRange | null>>();
  readonly guests = input.required<FieldTree<number>>();
  readonly limits = input.required<StayLimits>();

  protected readonly stayText = STAY_FIELD_TEXT;
  protected readonly guestsLabel = COMMON_TEXT.guests;
}
