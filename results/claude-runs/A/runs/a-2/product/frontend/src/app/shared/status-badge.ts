import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { BookingStatus } from '../core/api/models';
import { STATUS_LABELS } from '../core/format/format';

const STYLES: Record<BookingStatus, string> = {
  pending: 'border-ink bg-paper text-ink border-dashed',
  confirmed: 'border-ink bg-ink text-paper',
  call_requested: 'border-ink bg-mist text-ink',
  rejected: 'border-line bg-paper text-muted line-through decoration-1',
  cancelled: 'border-line bg-paper text-muted',
};

/** The state of a booking, told apart by its shape as well as its words (black and white brand). */
@Component({
  selector: 'ht-status-badge',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<span class="inline-flex border px-2 py-0.5 text-xs font-semibold whitespace-nowrap" [class]="style()" data-testid="status">{{
    label()
  }}</span>`,
})
export class StatusBadge {
  readonly status = input.required<BookingStatus>();
  protected readonly label = computed(() => STATUS_LABELS[this.status()]);
  protected readonly style = computed(() => STYLES[this.status()]);
}
