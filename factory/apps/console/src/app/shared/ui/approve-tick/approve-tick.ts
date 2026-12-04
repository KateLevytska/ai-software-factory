import { Component, input, output } from '@angular/core';
import { BRAND_TEXT } from '@shared/models/brand.constants';

/** The person's "Approve" of one item of the brand card (run-8 BUG-38). */
@Component({
  selector: 'fc-approve-tick',
  templateUrl: './approve-tick.html',
})
export class ApproveTick {
  /** What is approved, as the brand card names it (`listBrandItems`). */
  readonly item = input.required<string>();
  readonly checked = input.required<boolean>();
  /** What the tick is for, for a screen reader: "Approve Logo". */
  readonly label = input.required<string>();
  readonly toggled = output<boolean>();

  protected readonly text = BRAND_TEXT;
}
