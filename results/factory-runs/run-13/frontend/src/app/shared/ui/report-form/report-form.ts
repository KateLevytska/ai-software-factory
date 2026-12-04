import { Component, output } from '@angular/core';

/**
 * The report's form on glass (`ht-report-form`): the fields go in the slots `type`, `hotel` and
 * `period` and the button in `action`. In one row from `lg` with the tops aligned, a column on
 * phones. Its submit, by the button or Enter, is `submitted`; the page validates and builds.
 */
@Component({
  selector: 'ht-report-form',
  templateUrl: './report-form.html',
  host: { class: 'contents' },
})
export class ReportForm {
  /** The form was submitted. */
  readonly submitted = output<void>();

  protected submit(event: Event): void {
    event.preventDefault();
    this.submitted.emit();
  }
}
