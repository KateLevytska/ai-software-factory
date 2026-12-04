<div
  role="tablist"
  class="on-canvas flex rounded-card bg-canvas p-1 md:on-scrim md:gap-6 md:rounded-none md:border-b md:border-text/30 md:bg-transparent md:p-0"
  [attr.aria-label]="label()"
>
  @for (option of tabs(); track option.value) {
    <button
      #tab
      type="button"
      role="tab"
      class="flex-1 rounded-control px-4 py-2 font-medium md:flex-none md:rounded-none md:border-b-2"
      [class]="option.value === selected() ? tone.Selected : tone.Idle"
      [attr.aria-selected]="option.value === selected()"
      [attr.tabindex]="option.value === selected() ? 0 : -1"
      (click)="select(option.value)"
      (keydown.arrowright)="move(1)"
      (keydown.arrowleft)="move(-1)"
    >
      {{ option.label }}
    </button>
  }
</div>
