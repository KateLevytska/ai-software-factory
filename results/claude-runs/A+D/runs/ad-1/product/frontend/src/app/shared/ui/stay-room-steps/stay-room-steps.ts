import { Component, computed, input } from '@angular/core';
import { FieldTree, FormField } from '@angular/forms/signals';
import { Select } from 'primeng/select';
import { ChoiceOption } from '@shared/models/stay-change.model';
import { StayLimits } from '@shared/models/stay-limits.model';
import { StayRange } from '@shared/models/stay-range.model';
import { STAY_FIELD_TEXT } from '@shared/models/stay-texts.constants';
import { CascadeStep } from '@shared/ui/cascade-step/cascade-step';
import { DateRangeField } from '@shared/ui/date-range-field/date-range-field';
import { GuestsStepper } from '@shared/ui/guests-stepper/guests-stepper';
import { STAY_CHANGE_TEXT } from '@shared/ui/stay-change-dialog/stay-change-dialog.constants';

/**
 * The last two steps of a booking form (tpl-cascade-form): the guests and the dates, then one of
 * the rooms the server found free for them — or why there is none; a step between them (a change's
 * hotel) is projected. A customer's change and the front desk's new booking take the same steps.
 */
@Component({
  selector: 'ht-stay-room-steps',
  imports: [FormField, Select, CascadeStep, DateRangeField, GuestsStepper],
  template: `
    <ht-cascade-step [label]="text.stay" [open]="stayOpen()">
      <ht-guests-stepper [formField]="guests()" [label]="text.guests" />
      <ht-date-range-field
        [formField]="stay()"
        [texts]="stayText"
        [minDate]="limits().minDate"
        [maxDate]="limits().maxDate"
        [inFlow]="true"
      />
    </ht-cascade-step>
    <ng-content />
    <ht-cascade-step [label]="text.room" [open]="roomOpen()">
      @if (roomOptions().length) {
        <p-select
          class="w-full"
          [formField]="room()"
          [options]="roomOptions()"
          optionLabel="label"
          optionValue="value"
          [placeholder]="text.chooseRoom"
          [ariaLabel]="text.room"
        />
      } @else {
        <p class="text-text-secondary">{{ text.noRooms }}</p>
      }
    </ht-cascade-step>
  `,
  host: { class: 'contents' },
})
export class StayRoomSteps {
  readonly stay = input.required<FieldTree<StayRange | null>>();
  readonly guests = input.required<FieldTree<number>>();
  readonly room = input.required<FieldTree<string>>();
  readonly rooms = input<readonly ChoiceOption[]>([]);
  readonly limits = input.required<StayLimits>();
  readonly stayOpen = input(true);
  readonly roomOpen = input(false);

  protected readonly text = STAY_CHANGE_TEXT;
  protected readonly stayText = STAY_FIELD_TEXT;
  protected readonly roomOptions = computed(() => [...this.rooms()]);
}
