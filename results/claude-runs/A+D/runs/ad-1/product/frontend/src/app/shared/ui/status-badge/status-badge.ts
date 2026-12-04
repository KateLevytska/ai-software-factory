import { Component, computed, input } from '@angular/core';
import { BookingStatus } from '@shared/api/generated/api-models';
import { BOOKING_STATUS_LOOK } from '@shared/models/booking-status.constants';

/** A booking's state as a badge: its words in its tone; a rejection's reason on hover and focus. */
@Component({
  selector: 'ht-status-badge',
  template: `<span
    class="inline-flex items-center px-3 py-1 text-body-sm font-medium"
    [class]="look().tone"
    [attr.title]="reason()"
    [attr.tabindex]="reason() ? 0 : null"
    >{{ look().label }}</span
  >`,
})
export class StatusBadge {
  readonly status = input.required<BookingStatus>();
  readonly reason = input<string | null>(null);

  protected readonly look = computed(() => BOOKING_STATUS_LOOK[this.status()]);
}
