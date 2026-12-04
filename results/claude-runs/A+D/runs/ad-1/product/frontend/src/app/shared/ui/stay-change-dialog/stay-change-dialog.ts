import { Component, computed, input, linkedSignal, model, output } from '@angular/core';
import { outputFromObservable, toObservable } from '@angular/core/rxjs-interop';
import { FormField, form, required, submit } from '@angular/forms/signals';
import { Dialog } from 'primeng/dialog';
import { Select } from 'primeng/select';
import { StayInput } from '@shared/api/generated/api-models';
import { ChoiceOption, StayChangeModel, StayChangeQuery } from '@shared/models/stay-change.model';
import { STAY_FIELD_TEXT } from '@shared/models/stay-texts.constants';
import { StayLimits } from '@shared/models/stay-limits.model';
import { DialogFooter } from '@shared/ui/dialog-footer/dialog-footer';
import { CascadeStep } from '@shared/ui/cascade-step/cascade-step';
import { StayRoomSteps } from '@shared/ui/stay-room-steps/stay-room-steps';
import { countOpenSteps } from '@shared/utils/count-open-steps.util';
import { STAY_CHANGE_TEXT } from './stay-change-dialog.constants';

/** The steps of the form, in the order they open. */
enum Step {
  City = 1,
  Stay = 2,
  Hotel = 3,
}

/** A value kept only while the choices offer it: an earlier step's change resets the later ones. */
const keepOffered = (value: string, options: readonly ChoiceOption[]): string =>
  options.some(option => option.value === value) ? value : '';

/**
 * The change of a booking (tpl-cascade-form, BKG-LC-002): its steps open in order — the city (for a
 * customer), the guests and dates, the hotel (for a customer), the room — each offering only what
 * the server gives for the steps before it; it opens filled with the booking's values.
 */
@Component({
  selector: 'ht-stay-change-dialog',
  imports: [FormField, Dialog, Select, CascadeStep, DialogFooter, StayRoomSteps],
  templateUrl: './stay-change-dialog.html',
})
export class StayChangeDialog {
  readonly visible = model(false);
  readonly heading = input.required<string>();
  readonly initial = input.required<StayChangeModel>();
  /** The customer moves the booking to another city or hotel; the front desk keeps its hotel. */
  readonly withLocation = input(true);
  readonly cities = input<readonly ChoiceOption[]>([]);
  readonly hotels = input<readonly ChoiceOption[]>([]);
  readonly rooms = input<readonly ChoiceOption[]>([]);
  readonly limits = input.required<StayLimits>();
  readonly busy = input(false);
  readonly message = input<string | null>(null);
  readonly submitted = output<StayInput>();

  protected readonly text = STAY_CHANGE_TEXT;
  protected readonly cityOptions = computed(() => [...this.cities()]);
  protected readonly hotelOptions = computed(() => [...this.hotels()]);
  protected readonly model = linkedSignal(() => ({ ...this.initial() }));
  protected readonly changeForm = form(this.model, fields => {
    required(fields.stay, { message: STAY_FIELD_TEXT.pickBoth });
  });
  private readonly hotelId = computed(() =>
    this.withLocation() ? keepOffered(this.model().hotelId, this.hotels()) : this.model().hotelId
  );
  private readonly roomId = computed(() => keepOffered(this.model().roomId, this.rooms()));
  private readonly query = computed<StayChangeQuery | undefined>(() => {
    const { city, stay, guests } = this.model();
    return stay
      ? { city, hotelId: this.hotelId(), checkIn: stay.checkIn, checkOut: stay.checkOut, guests }
      : undefined;
  });
  /** The steps' answers so far: the page reads the next step's choices for them. */
  readonly queryChange = outputFromObservable(toObservable(this.query));

  protected readonly openSteps = computed(() =>
    countOpenSteps([
      !this.withLocation() || Boolean(this.model().city),
      Boolean(this.model().stay),
      Boolean(this.hotelId()),
      Boolean(this.roomId()),
    ])
  );
  protected readonly stayOpen = computed(() => this.openSteps() > Step.City);
  protected readonly hotelOpen = computed(() => this.openSteps() > Step.Stay);
  protected readonly roomOpen = computed(() => this.openSteps() > Step.Hotel);
  protected readonly ready = computed(() => Boolean(this.query() && this.roomId()));

  protected async save(): Promise<void> {
    await submit(this.changeForm, async () => {
      const query = this.query();
      if (query && this.roomId())
        this.submitted.emit({
          roomId: this.roomId(),
          checkIn: query.checkIn,
          checkOut: query.checkOut,
          guests: query.guests,
        });
      return undefined;
    });
  }
}
