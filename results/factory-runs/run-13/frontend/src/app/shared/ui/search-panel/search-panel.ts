import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, input, output } from '@angular/core';
import { SearchPanelVariant } from '@shared/models/search-panel-variant.enum';

/**
 * The design system's search panel (`ht-search-panel`): the search in one row on the photo, a white
 * card on phones. Default: the fields `destination`, `dates`, `guests`; `rooms`: `dates`, `guests`,
 * `rooms`, `category`. Each field goes in the slot of its name (`<ht-date-range-field slot="dates">`)
 * and the search button in `action` (`<ht-button slot="action" [type]="…Submit">`), so a screen
 * passes a field in any of its states — an error at the dates, the open calendar, a busy «Знайти».
 * The panel is a form: its submit, by the button or Enter, is `searched`; the page runs the search.
 * The host has no box of its own, so the `<form>` is the root.
 */
@Component({
  selector: 'ht-search-panel',
  imports: [NgTemplateOutlet],
  templateUrl: './search-panel.html',
  host: { class: 'contents' },
})
export class SearchPanel {
  readonly variant = input(SearchPanelVariant.Default);
  /** The panel was submitted: the page validates the fields and searches. */
  readonly searched = output<void>();

  protected readonly isRooms = computed(() => this.variant() === SearchPanelVariant.Rooms);

  protected submit(event: Event): void {
    event.preventDefault();
    this.searched.emit();
  }
}
