@if (pageCount() > 1) {
  <nav [attr.aria-label]="texts().label" class="flex items-center justify-center gap-2">
    <button
      type="button"
      class="on-canvas flex size-control cursor-pointer items-center justify-center rounded-control bg-canvas text-text hover:bg-background disabled:cursor-not-allowed disabled:opacity-50"
      [attr.aria-label]="texts().previous"
      [disabled]="isFirst()"
      (click)="movePage(-1)"
    >
      <__prefix__-icon name="chevron-left" />
    </button>
    @for (pagerPage of pages(); track pagerPage.index) {
      <button
        type="button"
        [class]="pagerPage.current ? look.Current : look.Other"
        [attr.aria-current]="pagerPage.current ? 'page' : null"
        [attr.aria-label]="pagerPage.label"
        (click)="select(pagerPage.index)"
      >
        {{ pagerPage.index + 1 }}
      </button>
    }
    <button
      type="button"
      class="on-canvas flex size-control cursor-pointer items-center justify-center rounded-control bg-canvas text-text hover:bg-background disabled:cursor-not-allowed disabled:opacity-50"
      [attr.aria-label]="texts().next"
      [disabled]="isLast()"
      (click)="movePage(1)"
    >
      <__prefix__-icon name="chevron-right" />
    </button>
  </nav>
}
