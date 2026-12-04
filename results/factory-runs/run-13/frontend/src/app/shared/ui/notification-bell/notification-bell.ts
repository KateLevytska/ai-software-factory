import { Component, computed, input, output } from '@angular/core';
import { BadgeVariant } from '@shared/models/badge-variant.enum';
import { Badge } from '@shared/ui/badge/badge';
import { Icon } from '@shared/ui/icon/icon';
import { NOTIFICATION_BELL_CLASS, NOTIFICATION_BELL_TEXT } from './notification-bell.constants';

/**
 * The bell of the header (`ht-notification-bell`): the trigger of the notifications' panel with the
 * unread count in a badge on its corner (none when nothing is unread). Its name is read as one
 * sentence, «Сповіщення, непрочитаних: 3»; when the count is not known yet it is just «Сповіщення».
 * The panel is opened by the screen: it takes the press (`pressed`) and says whether the panel is
 * open (`expanded`).
 */
@Component({
  selector: 'ht-notification-bell',
  imports: [Badge, Icon],
  templateUrl: './notification-bell.html',
  host: { class: 'contents' },
})
export class NotificationBell {
  /** The number of unread notifications; `null` while it is not known (the first read has not come). */
  readonly unreadCount = input<number | null>(null);
  /** The panel the bell opens is open: `aria-expanded`. */
  readonly expanded = input(false);
  /** The bell was pressed; the event goes along so the panel opens under the bell. */
  readonly pressed = output<Event>();

  protected readonly buttonClass = NOTIFICATION_BELL_CLASS;
  protected readonly countVariant = BadgeVariant.Count;
  protected readonly showBadge = computed(() => (this.unreadCount() ?? 0) > 0);
  /** The words a screen reader reads before the badge's number, or the whole sentence when there is no badge. */
  protected readonly words = computed(() => {
    const count = this.unreadCount();
    if (count === null) return NOTIFICATION_BELL_TEXT.title;
    return count > 0 ? NOTIFICATION_BELL_TEXT.unread : NOTIFICATION_BELL_TEXT.noneUnread;
  });
}
