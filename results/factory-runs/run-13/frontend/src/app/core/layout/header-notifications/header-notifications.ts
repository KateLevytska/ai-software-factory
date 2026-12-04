import {
  Component,
  ElementRef,
  OnDestroy,
  OnInit,
  computed,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { Popover } from 'primeng/popover';
import { RequestState } from '@core/errors/request-state';
import { NotificationsService } from '@core/notifications/notifications-service/notifications-service';
import { NOTIFICATIONS_CONFIG } from '@core/notifications/notifications.config';
import { NOTIFICATIONS_TEXT } from '@core/notifications/notifications.constants';
import type { NotificationViewModel } from '@core/notifications/models/notification.model';
import { ButtonVariant } from '@shared/models/button-variant.enum';
import { ListView } from '@shared/models/list-view.enum';
import { NotificationItemVariant } from '@shared/models/notification-item-variant.enum';
import { ToastService } from '@shared/services/toast-service/toast-service';
import { Button } from '@shared/ui/button/button';
import { Icon } from '@shared/ui/icon/icon';
import { NotificationBell } from '@shared/ui/notification-bell/notification-bell';
import { NotificationItem } from '@shared/ui/notification-item/notification-item';
import { NotificationPanel } from '@shared/ui/notification-panel/notification-panel';
import { findTriggerElement } from '@shared/utils/find-trigger-element.util';
import { listRange } from '@shared/utils/list-range.util';
import {
  NOTIFICATIONS_POPOVER_PT,
  PANEL_FOCUSABLE_CONTROL,
  VIEW_BY_STATUS,
} from './header-notifications.constants';

/**
 * The bell of the header with its list (UC-13, UC-14, BKG-NTF-001): shown only for a role the
 * product notifies, so a visitor and an admin never start it and nothing is asked of the API. It
 * starts the reading of the unread count when it appears and stops it when it goes. The list
 * opens in a popover under the bell: loading, failed (with a retry), empty and read, «Більше» for the
 * next page and «Прочитати» for all. A row marks its notification read and leads to its booking.
 */
@Component({
  selector: 'ht-header-notifications',
  imports: [Button, Icon, NotificationBell, NotificationItem, NotificationPanel, Popover],
  templateUrl: './header-notifications.html',
  host: { class: 'contents' },
})
export class HeaderNotifications implements OnInit, OnDestroy {
  private readonly notifications = inject(NotificationsService);
  private readonly toast = inject(ToastService);
  private readonly readOneRequest = new RequestState();
  private readonly readAllRequest = new RequestState();
  private readonly popover = viewChild.required(Popover);
  private readonly panel = viewChild.required(NotificationPanel, { read: ElementRef });
  /** The bell the panel opened under: the focus goes back to it when the panel closes. */
  private trigger: HTMLElement | null = null;

  protected readonly text = NOTIFICATIONS_TEXT;
  protected readonly popoverPt = NOTIFICATIONS_POPOVER_PT;
  protected readonly views = ListView;
  protected readonly textVariant = ButtonVariant.Text;
  protected readonly secondary = ButtonVariant.Secondary;
  protected readonly unreadVariant = NotificationItemVariant.Unread;
  protected readonly readVariant = NotificationItemVariant.Default;
  protected readonly skeletonVariant = NotificationItemVariant.Skeleton;
  protected readonly skeletons = listRange(1, NOTIFICATIONS_CONFIG.skeletonCount);
  protected readonly expanded = signal(false);
  protected readonly unreadCount = this.notifications.unreadCount;
  protected readonly items = this.notifications.items;
  protected readonly hasMore = this.notifications.hasMore;
  protected readonly readingAll = this.readAllRequest.busy;
  protected readonly hasUnread = computed(() => (this.unreadCount() ?? 0) > 0);
  protected readonly view = computed(() => {
    const view = VIEW_BY_STATUS[this.notifications.listStatus()];
    return view === ListView.Loaded && this.items().length === 0 ? ListView.Empty : view;
  });

  constructor() {
    effect(() => this.showFailure(this.readOneRequest.message()));
    effect(() => this.showFailure(this.readAllRequest.message()));
  }

  ngOnInit(): void {
    this.notifications.start();
  }

  ngOnDestroy(): void {
    this.notifications.stop();
  }

  protected toggle(event: Event): void {
    const trigger = findTriggerElement(event);
    this.trigger = trigger instanceof HTMLElement ? trigger : null;
    this.popover().toggle(event, trigger);
  }

  /** The panel shows: its list is read afresh, and a keyboard user's focus goes into it. */
  protected markShown(): void {
    this.expanded.set(true);
    this.notifications.loadFirstPage();
    const panel = this.panel().nativeElement as HTMLElement;
    queueMicrotask(() => panel.querySelector<HTMLElement>(PANEL_FOCUSABLE_CONTROL)?.focus());
  }

  protected markHidden(): void {
    this.expanded.set(false);
    if (this.trigger?.isConnected) this.trigger.focus({ preventScroll: true });
  }

  protected retry(): void {
    this.notifications.loadFirstPage();
  }

  protected loadMore(): void {
    this.notifications.loadNextPage();
  }

  protected readAll(): void {
    this.readAllRequest.run(this.notifications.markAllRead(), {
      texts: { fallback: NOTIFICATIONS_TEXT.readAllFailed },
    });
  }

  /** A row was pressed: the router leads to its booking; here it is marked read and the panel closes. */
  protected open(item: NotificationViewModel): void {
    this.popover().hide();
    if (!item.unread) return;
    this.readOneRequest.run(this.notifications.markRead(item.id), {
      texts: { fallback: NOTIFICATIONS_TEXT.readFailed },
    });
  }

  private showFailure(message: string | null): void {
    if (message !== null) this.toast.showError(message);
  }
}
