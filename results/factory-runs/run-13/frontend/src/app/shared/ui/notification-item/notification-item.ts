import { Component, computed, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NotificationItemVariant } from '@shared/models/notification-item-variant.enum';
import { NOTIFICATION_ITEM_TEXT } from './notification-item.constants';

/**
 * One notification of the bell's list (`ht-notification-item`): its type in words (slot `title`),
 * what it is about (the content) and when (slot `time`). The whole row is the link to the booking
 * and says it was pressed (`opened`), so the screen marks it read. Variants: read, `unread`, and
 * `skeleton` while the list loads.
 */
@Component({
  selector: 'ht-notification-item',
  imports: [RouterLink],
  templateUrl: './notification-item.html',
  host: { class: 'contents' },
})
export class NotificationItem {
  readonly variant = input(NotificationItemVariant.Default);
  /** Where the row leads: router commands. */
  readonly link = input<readonly string[]>([]);
  readonly queryParams = input<Readonly<Record<string, string>>>({});
  /** The row was pressed. */
  readonly opened = output<void>();

  protected readonly text = NOTIFICATION_ITEM_TEXT;
  protected readonly skeleton = computed(() => this.variant() === NotificationItemVariant.Skeleton);
  protected readonly unread = computed(() => this.variant() === NotificationItemVariant.Unread);
  protected readonly unreadVariant = NotificationItemVariant.Unread;
}
