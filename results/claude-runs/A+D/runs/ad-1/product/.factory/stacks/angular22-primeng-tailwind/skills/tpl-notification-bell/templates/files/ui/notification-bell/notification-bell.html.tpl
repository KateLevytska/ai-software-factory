<button
  type="button"
  class="relative flex size-control items-center justify-center rounded-control hover:bg-background focus-visible:outline-2"
  [attr.aria-label]="buttonLabel()"
  aria-haspopup="dialog"
  [attr.aria-expanded]="open()"
  (click)="toggle($event)"
>
  <__prefix__-icon name="bell" />
  @if (badge(); as shown) {
    <span
      class="absolute -top-0.5 -right-0.5 flex min-w-5 items-center justify-center rounded-badge bg-danger px-1 text-body-sm text-text-inverse"
      aria-hidden="true"
      >{{ shown }}</span
    >
  }
</button>
<p-popover #panel (onShow)="markOpen()" (onHide)="markClosed()">
  <section class="flex w-screen max-w-sm flex-col gap-3 text-text" [attr.aria-label]="texts().heading">
    <div class="flex items-center justify-between gap-3">
      <h2 class="font-heading text-subtitle font-medium">{{ texts().heading }}</h2>
      @if (unreadCount() > 0) {
        <button pButton type="button" [text]="true" size="small" (click)="readAll.emit()">
          {{ texts().readAll }}
        </button>
      }
    </div>
    <ul class="flex max-h-96 flex-col gap-1 overflow-y-auto">
      @for (item of items(); track item.id) {
        <li>
          <button
            type="button"
            class="flex w-full gap-3 rounded-control p-3 text-left hover:bg-background"
            (click)="select(item)"
          >
            <span class="mt-2 size-2 shrink-0 rounded-badge" [class.bg-primary]="item.unread">
              @if (item.unread) {
                <span class="sr-only">{{ texts().unread }}</span>
              }
            </span>
            <span class="flex flex-col gap-1">
              <span class="font-medium" [class.font-semibold]="item.unread">{{ item.title }}</span>
              <span class="text-body-sm">{{ item.details }}</span>
              @if (item.reason) {
                <span class="text-body-sm text-text-secondary">{{ item.reason }}</span>
              }
              <span class="text-body-sm text-text-secondary">{{ item.time }}</span>
            </span>
          </button>
        </li>
      } @empty {
        <li class="py-6 text-center text-text-secondary">{{ texts().empty }}</li>
      }
    </ul>
    @if (hasMore()) {
      <button pButton type="button" [outlined]="true" (click)="moreRequested.emit()">{{ texts().more }}</button>
    }
  </section>
</p-popover>
