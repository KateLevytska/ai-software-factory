import { Component, LOCALE_ID, computed, inject, input, model } from '@angular/core';
import { FormField, disabled as setDisabled, form } from '@angular/forms/signals';
import { InputNumber } from 'primeng/inputnumber';
import type { PluralWords } from '@shared/models/plural-words.model';
import { NO_BREAK_SPACE } from '@shared/models/typography.constants';
import { findPluralNoun } from '@shared/utils/find-plural-noun.util';
import { BaseFieldControl } from '../base-field-control/base-field-control';
import { NUMBER_FIELD_PARTS } from './number-field.constants';

/**
 * A number typed with its unit in the value (`ht-number-field`): a PrimeNG `p-inputnumber` in the
 * design's frame, showing «2 200 ₴ за ніч» or «2 гості» — the unit follows the number in the plural of
 * the locale (DEF-DS-04). The value is null while nothing is typed; it stops at `min` and `max`. The
 * label names the field and is its words while it is empty.
 */
@Component({
  selector: 'ht-number-field',
  imports: [InputNumber, FormField],
  templateUrl: './number-field.html',
  host: { class: 'contents' },
})
export class NumberField extends BaseFieldControl<number | null> {
  readonly value = model<number | null>(null);
  readonly min = input<number>();
  readonly max = input<number>();
  /** The unit after the number: by the plural category, or one text that never changes. */
  readonly units = input<PluralWords | string>();
  /** The most decimals typed: none for a count, two for a price or an area. */
  readonly fractionDigits = input(0);

  protected readonly locale = inject(LOCALE_ID);
  protected readonly parts = NUMBER_FIELD_PARTS;
  protected readonly suffix = computed(() => {
    const units = this.units();
    const value = this.value();
    return units && value !== null
      ? `${NO_BREAK_SPACE}${findPluralNoun(units, value, this.locale)}`
      : undefined;
  });
  protected readonly pt = computed(() => ({
    host: { class: 'contents' },
    pcInputText: {
      root: {
        class: this.parts.control,
        'aria-invalid': this.isInvalid() ? 'true' : null,
        'aria-describedby': this.describedBy(),
      },
    },
  }));
  protected readonly innerForm = form(this.value, path => {
    setDisabled(path, () => this.disabled());
  });
}
