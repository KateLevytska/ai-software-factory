import { Component, computed, input } from '@angular/core';
import { FieldLabels } from '@core/theme/field-labels.enum';
import { readFieldLabels } from '@core/theme/read-field-labels.util';

/** The label over the frame, or only the control's accessible name (DEF-DS-04). */
const LABEL_LOOK = {
  [FieldLabels.Visible]: 'text-body-sm font-medium text-text',
  [FieldLabels.Hidden]: 'sr-only',
} as const satisfies Record<FieldLabels, string>;

/**
 * A field of a search panel (reference-frontend book-table-form): its label over a frame with the
 * field's icon (projected `fieldIcon`, decorative) and the control (projected content: a borderless
 * PrimeNG control whose id is `fieldId`). Every frame is one control high, with one border and one
 * padding (DEF-DS-01); the label is visible or read by screen readers only, as the product chose
 * (`PRODUCT_CONFIG.brand.fieldLabels`, DEF-DS-04), and the icon and placeholder say the rest.
 */
@Component({
  selector: '__prefix__-search-field',
  template: `
    <label [for]="fieldId()" [class]="labelLook()">{{ label() }}</label>
    <span
      class="on-canvas flex h-control items-center gap-3 rounded-control border border-border bg-canvas px-3 focus-within:border-primary"
    >
      <span class="shrink-0 text-text-secondary"><ng-content select="[fieldIcon]" /></span>
      <span class="flex min-w-0 flex-1 items-center"><ng-content /></span>
    </span>
  `,
  host: { class: 'flex flex-col gap-1 lg:flex-1' },
})
export class SearchField {
  readonly label = input.required<string>();
  readonly fieldId = input.required<string>();
  /** A row whose other fields show their labels shows this one too, so the frames stay on one line. */
  readonly labels = input(readFieldLabels());

  protected readonly labelLook = computed(() => LABEL_LOOK[this.labels()]);
}
