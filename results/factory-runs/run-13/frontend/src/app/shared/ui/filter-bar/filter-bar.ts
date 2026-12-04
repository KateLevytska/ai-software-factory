import { Component, computed, model } from '@angular/core';
import { ButtonVariant } from '@shared/models/button-variant.enum';
import { FilterBarVariant } from '@shared/models/filter-bar-variant.enum';
import { Button } from '@shared/ui/button/button';
import { Icon } from '@shared/ui/icon/icon';
import { FILTER_BAR_CONTENT, FILTER_BAR_TEXT } from './filter-bar.constants';

/**
 * The filters of a list (`ht-filter-bar`): what the screen puts in it (the price filter, the
 * amenities, «Скинути») stands in one row from `lg`; below it they lie behind the «Фільтри» button
 * (`aria-expanded`), which opens them under it. `open` is that state: the default variant is closed
 * on phones, `open` has the filters shown. The sort is not here: it stands beside the count. The
 * host has no box of its own, so the template's `<div>` is the root.
 */
@Component({
  selector: 'ht-filter-bar',
  imports: [Button, Icon],
  templateUrl: './filter-bar.html',
  host: { class: 'contents' },
})
export class FilterBar {
  /** Whether the filters are shown below `lg`. */
  readonly open = model(false);

  protected readonly text = FILTER_BAR_TEXT;
  protected readonly buttonVariant = ButtonVariant.Secondary;
  protected readonly contentClass = computed(
    () => FILTER_BAR_CONTENT[this.open() ? FilterBarVariant.Open : FilterBarVariant.Default]
  );

  protected toggle(): void {
    this.open.update(open => !open);
  }
}
