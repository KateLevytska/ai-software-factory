<div class="grid grid-cols-2 items-start gap-3">
  @for (trigger of triggers(); track trigger.labelId) {
    <div class="flex flex-col gap-1">
      <span [class]="labelLook()" [id]="trigger.labelId">{{ trigger.label }}</span>
      <button
        type="button"
        [class]="triggerLook()"
        aria-haspopup="dialog"
        [attr.aria-labelledby]="trigger.labelId"
        [attr.aria-expanded]="open()"
        [attr.aria-controls]="panelId"
        (click)="toggle()"
      >
        <__prefix__-icon name="calendar" />
        <span class="flex-1 truncate font-medium">{{ trigger.value }}</span>
        <__prefix__-icon name="chevron-down" />
      </button>
    </div>
  }
</div>
@if (open()) {
  <div [class]="panelLook()">
    <div
      [id]="panelId"
      role="dialog"
      [attr.aria-label]="texts().calendarLabel"
      class="on-canvas flex flex-col gap-3 rounded-card bg-canvas p-4 text-text shadow-lg"
    >
      <p-datepicker
        [formField]="draftForm"
        selectionMode="range"
        [inline]="true"
        [numberOfMonths]="months"
        [defaultDate]="shownMonth()"
        [minDate]="minDate()"
        [maxDate]="lastOfferedDay()"
        [firstDayOfWeek]="firstDayOfWeek"
        styleClass="w-full"
        (onSelect)="pickDay()"
      />
      <p class="border-t border-border pt-3 font-medium">{{ summary() }}</p>
      <div class="flex justify-between gap-2">
        <button pButton type="button" [text]="true" (click)="clear()">{{ texts().clear }}</button>
        <button pButton type="button" [disabled]="!draftStay()" (click)="apply()">{{ texts().apply }}</button>
      </div>
    </div>
  </div>
}
<div class="min-h-5 text-body-sm text-danger" aria-live="polite">
  @for (message of messages(); track message) {
    <p>{{ message }}</p>
  }
</div>
