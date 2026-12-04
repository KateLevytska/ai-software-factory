import { Component, computed, input, model } from '@angular/core';
import { PageLook } from '../../models/page-look.enum';
import { PagerPage } from '../../models/pager-page.model';
import { PagerTexts } from '../../models/pager-texts.model';
import { listPageNumbers } from '../../utils/list-page-numbers.util';
import { Icon } from '@shared/ui/icon/icon';

/** Numbered pages a pager shows around the current one. */
const PAGES_SHOWN = 5;

/**
 * Numbered pages of a list (pattern resource-catalog): previous, a window of page numbers (the
 * current one marked) and next; hidden while there is one page. `page` is 0-based, as the API's.
 */
@Component({
  selector: '__prefix__-page-pager',
  imports: [Icon],
  templateUrl: './page-pager.html',
})
export class PagePager {
  readonly page = model(0);
  readonly pageCount = input.required<number>();
  readonly texts = input.required<PagerTexts>();

  protected readonly look = PageLook;
  protected readonly pages = computed<PagerPage[]>(() =>
    listPageNumbers(this.page(), this.pageCount(), PAGES_SHOWN).map(index => ({
      index,
      label: this.texts().page(index + 1),
      current: index === this.page(),
    }))
  );
  protected readonly isFirst = computed(() => this.page() === 0);
  protected readonly isLast = computed(() => this.page() >= this.pageCount() - 1);

  protected select(page: number): void {
    this.page.set(page);
  }

  protected movePage(offset: number): void {
    this.page.update(page => page + offset);
  }
}
