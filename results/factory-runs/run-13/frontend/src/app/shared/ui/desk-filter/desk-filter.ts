import { Component, output } from '@angular/core';

/**
 * The filter of the front desk (`ht-desk-filter`, UC-15): the fields go in the slots of their
 * names — `dates`, `hotel` (only for one who serves several), `room`, `states`, `guest` — and the
 * search button in `action`. In one row from `lg`, a white card on phones. The filter is a form:
 * its submit, by the button or Enter, is `searched`; the page runs the search. The host has no box
 * of its own, so the `<form>` is the root.
 */
@Component({
  selector: 'ht-desk-filter',
  templateUrl: './desk-filter.html',
  host: { class: 'contents' },
})
export class DeskFilter {
  /** The filter was submitted: the page validates the fields and searches. */
  readonly searched = output<void>();

  protected submit(event: Event): void {
    event.preventDefault();
    this.searched.emit();
  }
}
