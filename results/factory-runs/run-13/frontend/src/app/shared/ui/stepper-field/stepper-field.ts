import { Component, LOCALE_ID, computed, inject, input, model } from '@angular/core';
import type { PluralWords } from '@shared/models/plural-words.model';
import { NO_BREAK_SPACE } from '@shared/models/typography.constants';
import { Icon } from '@shared/ui/icon/icon';
import { findPluralNoun } from '@shared/utils/find-plural-noun.util';
import { BaseFieldControl } from '../base-field-control/base-field-control';
import {
  STEPPER_FIELD_PARTS,
  STEPPER_FIELD_TEXT,
  STEPPER_PLUS_COUNT,
} from './stepper-field.constants';

/**
 * A number with minus and plus (`ht-stepper-field`) for Signal Forms: its middle always shows the
 * value with its noun in the plural of the locale («1 гість», «2 гості», «5 гостей»), never a bare
 * number (DEF-DS-04). The buttons stop at `min` and `max` (a button is disabled at its limit). The
 * label names the group for screen readers.
 */
@Component({
  selector: 'ht-stepper-field',
  imports: [Icon],
  templateUrl: './stepper-field.html',
  host: { class: 'contents' },
})
export class StepperField extends BaseFieldControl<number> {
  readonly value = model(0);
  /** The limits come from the form's rules (`min`, `max` of the schema) or from the screen; none is no limit. */
  readonly min = input<number>();
  readonly max = input<number>();
  /** The noun of the value: by the plural category, or one word that never changes. */
  readonly units = input.required<PluralWords | string>();
  /** From this value on the number means «so many and more» («3+ номерів», a bucket of the API); none: every value is itself. */
  readonly plusFrom = input<number>();
  /** The words of the value 0 when 0 means «not chosen» («Усі номери»): the value is then never a bare number. */
  readonly zeroText = input<string>();

  private readonly locale = inject(LOCALE_ID);
  protected readonly text = STEPPER_FIELD_TEXT;
  protected readonly parts = STEPPER_FIELD_PARTS;
  protected readonly valueText = computed(() => {
    const value = this.value();
    const zero = this.zeroText();
    if (value === 0 && zero !== undefined) return zero;
    const isPlus = value >= (this.plusFrom() ?? Infinity);
    const units = this.units();
    const number = isPlus ? `${value}+` : `${value}`;
    const noun = isPlus
      ? findPluralNoun(units, STEPPER_PLUS_COUNT, this.locale)
      : findPluralNoun(units, value, this.locale);
    return `${number}${NO_BREAK_SPACE}${noun}`;
  });
  protected readonly atMin = computed(
    () => this.disabled() || this.value() <= (this.min() ?? -Infinity)
  );
  protected readonly atMax = computed(
    () => this.disabled() || this.value() >= (this.max() ?? Infinity)
  );

  protected changeValue(delta: number): void {
    this.value.set(
      Math.min(this.max() ?? Infinity, Math.max(this.min() ?? -Infinity, this.value() + delta))
    );
  }
}
