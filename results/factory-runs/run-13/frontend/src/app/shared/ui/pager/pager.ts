import { Component, computed, input, model } from '@angular/core';
import { Icon } from '@shared/ui/icon/icon';
import { listPagerPages } from '@shared/utils/list-pager-pages.util';
import { PAGER_CONFIG } from './pager.config';
import { PAGER_PARTS, PAGER_TEXT } from './pager.constants';

/**
 * The design system's pager (`ht-pager`): previous, the numbered pages (the current one filled and
 * `aria-current="page"`) and next. The page owns the number of the current page (`page`, from 1) and
 * the count of pages; it shows a window of them round the current page. Previous is disabled on the
 * first page and next on the last.
 */
@Component({
  selector: 'ht-pager',
  imports: [Icon],
  templateUrl: './pager.html',
  host: { class: 'contents' },
})
export class Pager {
  /** The current page, counted from 1. */
  readonly page = model.required<number>();
  /** How many pages there are. */
  readonly pageCount = input.required<number>();

  protected readonly text = PAGER_TEXT;
  protected readonly parts = PAGER_PARTS;
  protected readonly pages = computed(() =>
    listPagerPages(this.page(), this.pageCount(), PAGER_CONFIG.visiblePages)
  );
  protected readonly onFirst = computed(() => this.page() <= 1);
  protected readonly onLast = computed(() => this.page() >= this.pageCount());
}
