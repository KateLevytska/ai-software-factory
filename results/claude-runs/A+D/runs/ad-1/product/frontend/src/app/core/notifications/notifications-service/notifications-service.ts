import { Service, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map, tap } from 'rxjs';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { buildApiPath } from '@core/http/build-api-path.util';
import { Notification, NotificationPage, UnreadCount } from '@shared/api/generated/api-models';
import { NotificationItem } from '@shared/models/notification-item.model';
import { formatStay } from '@shared/utils/format-stay.util';
import { formatTimeAgo } from '@shared/utils/format-time-ago.util';
import { NotificationEndpoint } from '../notification-endpoint.enum';
import { NOTIFICATION_TITLES } from '../notifications.constants';

/** A notification of the bell with the booking it opens. */
interface BellNotification extends NotificationItem {
  readonly bookingId: string;
}

const markItemRead = (items: readonly BellNotification[], id: string): BellNotification[] =>
  items.map(item => (item.id === id ? { ...item, unread: false } : item));

const markAllItemsRead = (items: readonly BellNotification[]): BellNotification[] =>
  items.map(item => ({ ...item, unread: false }));

const toBellNotification = (notification: Notification, now: number): BellNotification => ({
  id: notification.id,
  bookingId: notification.bookingId,
  title: NOTIFICATION_TITLES[notification.type],
  details: `${notification.hotelName} · ${formatStay(notification.checkIn, notification.checkOut)}`,
  reason: notification.reason,
  time: formatTimeAgo(notification.createdAt, now),
  unread: !notification.read,
});

/**
 * The signed-in user's notifications (BKG-NTF-001): the unread count, the list a page at a time and
 * marking them read. `arrivals` grows when the count grows, so an open staff page reads its list
 * again (BKG-DESK-001). Only the roles that receive notifications use it; an admin never does.
 */
@Service()
export class NotificationsService {
  private readonly http = inject(HttpClient);
  private readonly count = signal(0);
  private readonly loaded = signal<readonly BellNotification[]>([]);
  private readonly total = signal(0);
  private readonly arrivalCount = signal(0);

  readonly unreadCount = this.count.asReadonly();
  readonly items = this.loaded.asReadonly();
  readonly hasMore = computed(() => this.loaded().length < this.total());
  readonly arrivals = this.arrivalCount.asReadonly();

  /** Reads the unread count; a larger count than before is a new notification. */
  refreshCount(): Observable<number> {
    return this.http.get<UnreadCount>(NotificationEndpoint.UnreadCount).pipe(
      map(answer => answer.count),
      tap(count => {
        if (count > this.count()) this.arrivalCount.update(arrivals => arrivals + 1);
        this.count.set(count);
      })
    );
  }

  /** Reads the first page, or the next one with `more`; newest first. */
  loadPage(more: boolean, now: number): Observable<void> {
    const size = PRODUCT_CONFIG.domain.pages.notifications;
    const page = more ? Math.ceil(this.loaded().length / size) : 0;
    return this.http
      .get<NotificationPage>(NotificationEndpoint.List, { params: { page, size } })
      .pipe(
        map(answer => {
          const items = answer.items.map(item => toBellNotification(item, now));
          this.loaded.set(more ? [...this.loaded(), ...items] : items);
          this.total.set(answer.total);
        })
      );
  }

  markRead(id: string): Observable<void> {
    return this.http.post<void>(buildApiPath(NotificationEndpoint.Read, { id }), null).pipe(
      tap(() => {
        const wasUnread = this.loaded().some(item => item.id === id && item.unread);
        this.loaded.update(items => markItemRead(items, id));
        if (wasUnread) this.count.update(count => Math.max(0, count - 1));
      })
    );
  }

  markAllRead(): Observable<void> {
    return this.http.post<void>(NotificationEndpoint.ReadAll, null).pipe(
      tap(() => {
        this.loaded.update(markAllItemsRead);
        this.count.set(0);
      })
    );
  }

  /** The booking a loaded notification names. */
  findBookingId(id: string): string | null {
    return this.loaded().find(item => item.id === id)?.bookingId ?? null;
  }

  /** Forgets everything when the user signs out. */
  clear(): void {
    this.count.set(0);
    this.loaded.set([]);
    this.total.set(0);
  }
}
