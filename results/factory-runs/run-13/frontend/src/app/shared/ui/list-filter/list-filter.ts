import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, input } from '@angular/core';
import { ListFilterVariant } from '@shared/models/list-filter-variant.enum';
import { LIST_FILTER_PARTS, LIST_FILTER_STATUS_CLASS } from './list-filter.constants';

/**
 * The design system's list filter (`ht-list-filter`): the search (slot `search`) and, in the default
 * variant, the status filter (slot `status`) in one `role="search"` form, side by side from `lg` with
 * their tops aligned. The `search` variant holds the search alone. The page owns the fields and the
 * values; pressing Enter in the search sends nothing.
 */
@Component({
  selector: 'ht-list-filter',
  imports: [NgTemplateOutlet],
  templateUrl: './list-filter.html',
  host: { class: 'contents' },
})
export class ListFilter {
  readonly variant = input(ListFilterVariant.Default);

  protected readonly parts = computed(() => LIST_FILTER_PARTS[this.variant()]);
  protected readonly hasStatus = computed(() => this.variant() === ListFilterVariant.Default);
  protected readonly statusClass = LIST_FILTER_STATUS_CLASS;
}
