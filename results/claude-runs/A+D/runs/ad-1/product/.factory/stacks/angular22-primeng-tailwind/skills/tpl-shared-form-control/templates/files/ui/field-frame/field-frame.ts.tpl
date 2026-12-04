import { Component, computed, input } from '@angular/core';
import { FieldLabels } from '@core/theme/field-labels.enum';
import { readFieldLabels } from '@core/theme/read-field-labels.util';
import { buildFieldIds } from '@shared/utils/build-field-ids.util';

/** How the label looks by the product's choice (DEF-DS-04). */
const LABEL_CLASS = {
  [FieldLabels.Visible]: 'font-medium',
  [FieldLabels.Hidden]: 'sr-only',
} as const satisfies Record<FieldLabels, string>;

/**
 * The frame every form field shares: its label, the projected input, a hint and the shown errors.
 * An element marked `fieldAside` goes to the right of the label (the strength of a new password).
 * With the product's labels hidden (DEF-DS-04) the label is read by screen readers only; the field
 * names itself by its placeholder.
 */
@Component({
  selector: '__prefix__-field-frame',
  templateUrl: './field-frame.html',
})
export class FieldFrame {
  readonly label = input.required<string>();
  /** Id of the projected input: the label points at it, the hint and errors are named after it. */
  readonly inputId = input.required<string>();
  readonly hint = input<string>();
  readonly messages = input<readonly string[]>([]);
  /** The product's choice of labels (`PRODUCT_CONFIG.brand.fieldLabels`). */
  readonly labels = input(readFieldLabels());

  protected readonly labelClass = computed(() => LABEL_CLASS[this.labels()]);

  protected readonly ids = computed(() => buildFieldIds(this.inputId()));
}
