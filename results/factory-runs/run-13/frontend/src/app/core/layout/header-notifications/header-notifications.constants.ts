import { NotificationListStatus } from '@core/notifications/notification-list-status.enum';
import { ListView } from '@shared/models/list-view.enum';

/** What the panel shows for each state of the list's read (a read list with no rows is the empty state, decided by the component). */
export const VIEW_BY_STATUS: Record<NotificationListStatus, ListView> = {
  [NotificationListStatus.Idle]: ListView.Loading,
  [NotificationListStatus.Loading]: ListView.Loading,
  [NotificationListStatus.Failed]: ListView.Error,
  [NotificationListStatus.Loaded]: ListView.Loaded,
};

/**
 * The library's own frame is taken off (`unstyled`): the panel's template draws its frame, border and
 * shadow. What stays is the position the library aligns and a small gap under the bell.
 */
export const NOTIFICATIONS_POPOVER_PT = { root: { class: 'absolute mt-1' } } as const;

/** What the focus can go to inside the panel: where it goes when the panel is opened with the keyboard. */
export const PANEL_FOCUSABLE_CONTROL = 'a[href], button:not([disabled])';
