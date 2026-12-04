import { Component, computed, input, output, signal, viewChild } from '@angular/core';
import { ButtonDirective } from 'primeng/button';
import { Popover } from 'primeng/popover';
import { NOTIFICATION_BELL_CONFIG } from '../../config/notification-bell.config';
import { NotificationBellTexts } from '../../models/notification-bell-texts.model';
import { NotificationItem } from '../../models/notification-item.model';
import { formatBadgeCount } from '../../utils/format-badge-count.util';
import { Icon } from '@shared/ui/icon/icon';

/**
 * A signed-in user's notifications in the header (reference-frontend header/notifications): the bell
 * with the unread count; under it the list, newest first, with an unread mark, a one-word
 * mark-all-read, More and the empty state. Only a role the product notifies has it (DEF-UI-03). Presentational: the shell loads the list when it opens and
 * marks a chosen item read before it goes to the item's page.
 */
@Component({
  selector: '__prefix__-notification-bell',
  imports: [Icon, ButtonDirective, Popover],
  templateUrl: './notification-bell.html',
})
export class NotificationBell {
  readonly unreadCount = input(0);
  readonly items = input<readonly NotificationItem[]>([]);
  readonly hasMore = input(false);
  readonly texts = input.required<NotificationBellTexts>();
  readonly opened = output<void>();
  readonly selected = output<NotificationItem>();
  readonly readAll = output<void>();
  readonly moreRequested = output<void>();

  private readonly panel = viewChild.required<Popover>('panel');
  protected readonly open = signal(false);
  protected readonly badge = computed(() =>
    formatBadgeCount(this.unreadCount(), NOTIFICATION_BELL_CONFIG.maxBadgeCount)
  );
  protected readonly buttonLabel = computed(() => this.texts().button(this.unreadCount()));

  protected toggle(event: Event): void {
    this.panel().toggle(event);
  }

  protected markOpen(): void {
    this.open.set(true);
    this.opened.emit();
  }

  protected markClosed(): void {
    this.open.set(false);
  }

  protected select(item: NotificationItem): void {
    this.panel().hide();
    this.selected.emit(item);
  }
}
