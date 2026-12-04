import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { Icon } from './icon';

/** Pages of a list: «Сторінка 2 з 5» with previous and next. */
@Component({
  selector: 'ht-pager',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (pages() > 1) {
      <nav class="mt-8 flex items-center justify-center gap-2" aria-label="Сторінки">
        <button
          type="button"
          class="yc-btn-outline yc-btn-sm"
          [disabled]="page() <= 1"
          (click)="go.emit(page() - 1)"
          aria-label="Попередня сторінка"
        >
          <ht-icon name="chevron-left" size="1rem" />
        </button>
        @for (number of numbers(); track number) {
          <button
            type="button"
            class="yc-btn-sm min-w-9"
            [class]="number === page() ? 'yc-btn' : 'yc-btn-outline'"
            [attr.aria-current]="number === page() ? 'page' : null"
            [attr.aria-label]="'Сторінка ' + number"
            (click)="go.emit(number)"
          >
            {{ number }}
          </button>
        }
        <button
          type="button"
          class="yc-btn-outline yc-btn-sm"
          [disabled]="page() >= pages()"
          (click)="go.emit(page() + 1)"
          aria-label="Наступна сторінка"
        >
          <ht-icon name="chevron-right" size="1rem" />
        </button>
      </nav>
    }
  `,
})
export class Pager {
  readonly page = input.required<number>();
  readonly total = input.required<number>();
  readonly pageSize = input.required<number>();
  readonly go = output<number>();

  protected readonly pages = computed(() => Math.max(1, Math.ceil(this.total() / this.pageSize())));
  protected readonly numbers = computed(() => {
    const last = this.pages();
    const start = Math.max(1, Math.min(this.page() - 2, last - 4));
    return Array.from({ length: Math.min(5, last) }, (_, i) => start + i);
  });
}
