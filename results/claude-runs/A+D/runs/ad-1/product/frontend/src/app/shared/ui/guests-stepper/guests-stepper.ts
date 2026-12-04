import { Component, computed, input, model } from '@angular/core';
import { FormValueControl } from '@angular/forms/signals';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { GUEST_FORMS } from '@shared/models/stay-texts.constants';
import { Icon } from '@shared/ui/icon/icon';
import { choosePlural } from '@shared/utils/choose-plural.util';

const { guestsMin, guestsMax } = PRODUCT_CONFIG.domain.stay;

/**
 * The party size as a stepper (BKG-INV-002, DEF-DS-04): the number always with its noun
 * («2 гості»), − and + within the limits; a Signal Forms control (FE-FORM-03).
 */
@Component({
  selector: 'ht-guests-stepper',
  imports: [Icon],
  template: `
    <div
      class="flex h-control items-center justify-between gap-2 border border-border bg-canvas on-canvas"
      role="group"
      [attr.aria-label]="label()"
    >
      <button
        type="button"
        class="flex size-control items-center justify-center hover:bg-background disabled:opacity-40"
        [attr.aria-label]="lessLabel()"
        [disabled]="value() <= least()"
        (click)="change(-1)"
      >
        <ht-icon name="minus" />
      </button>
      <output class="font-medium" aria-live="polite">{{ shown() }}</output>
      <button
        type="button"
        class="flex size-control items-center justify-center hover:bg-background disabled:opacity-40"
        [attr.aria-label]="moreLabel()"
        [disabled]="value() >= most()"
        (click)="change(1)"
      >
        <ht-icon name="plus" />
      </button>
    </div>
  `,
})
export class GuestsStepper implements FormValueControl<number> {
  readonly value = model<number>(guestsMin);
  readonly label = input('Гості');
  readonly least = input<number>(guestsMin);
  readonly most = input<number>(guestsMax);
  readonly lessLabel = input('Менше гостей');
  readonly moreLabel = input('Більше гостей');

  protected readonly shown = computed(() => choosePlural(this.value(), GUEST_FORMS));

  protected change(step: number): void {
    this.value.update(count => Math.min(this.most(), Math.max(this.least(), count + step)));
  }
}
