import { DOCUMENT } from '@angular/common';
import { HttpClient, HttpParams } from '@angular/common/http';
import { DestroyRef, LOCALE_ID, Service, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Observable, finalize, tap } from 'rxjs';
import type { NotifiedRole } from '@core/auth/auth.constants';
import { SessionService } from '@core/auth/session-service/session-service';
import { UserRole } from '@core/auth/user-role.enum';
import { buildApiPath } from '@core/http/build-api-path.util';
import type {
  Notification,
  NotificationPage,
  UnreadNotifications,
} from '@shared/api/generated/api-models';
import { NotificationListStatus } from '../notification-list-status.enum';
import { NotificationEndpoint } from '../notification-endpoint.enum';
import type { NotificationViewModel } from '../models/notification.model';
import { NOTIFICATIONS_CONFIG } from '../notifications.config';
import { toNotificationView } from '../utils/to-notification-view.util';

/**
 * The notifications of the signed-in customer or receptionist (UC-13, UC-14, BKG-NTF-001): the
 * unread count read every `pollMs` while the tab is shown (nothing is sent while it is hidden; it is
 * read again the moment the tab shows), the pages of the list, and reading one or all. A newer
 * notification than the last one seen is an arrival (`arrivals` grows), so a page that lists what
 * notifications are about reads its list again (UC-14). Started by the bell only: a role that is
 * never notified never starts it, so nothing is asked.
 */
@Service()
export class NotificationsService {
  private readonly http = inject(HttpClient);
  private readonly session = inject(SessionService);
  private readonly document = inject(DOCUMENT);
  private readonly destroyRef = inject(DestroyRef);
  private readonly locale = inject(LOCALE_ID);

  private readonly count = signal<number | null>(null);
  private readonly loaded = signal<readonly Notification[]>([]);
  private readonly total = signal(0);
  private readonly status = signal(NotificationListStatus.Idle);
  private readonly now = signal(new Date());
  private readonly arrivalCount = signal(0);
  private latestId: string | null | undefined;
  private timer: ReturnType<typeof setInterval> | undefined;
  private counting = false;
  private readonly showAgain = (): void => this.readCountWhenShown();

  /** The unread count; null until the first read has answered. */
  readonly unreadCount = this.count.asReadonly();
  readonly listStatus = this.status.asReadonly();
  /** How many times a newer notification has arrived since the bell started. */
  readonly arrivals = this.arrivalCount.asReadonly();
  readonly items = computed<readonly NotificationViewModel[]>(() => {
    const role: NotifiedRole =
      this.session.user()?.role === UserRole.Receptionist
        ? UserRole.Receptionist
        : UserRole.Customer;
    const context = { role, now: this.now(), locale: this.locale };
    return this.loaded().map(notification => toNotificationView(notification, context));
  });
  readonly hasMore = computed(() => this.loaded().length < this.total());

  /** Starts reading the unread count: at once, every `pollMs`, and when the tab is shown again. */
  start(): void {
    if (this.timer !== undefined) return;
    this.readCount();
    this.timer = setInterval(() => this.readCountWhenShown(), NOTIFICATIONS_CONFIG.pollMs);
    this.document.addEventListener('visibilitychange', this.showAgain);
  }

  /** Stops reading and forgets what was read: the next person to sign in starts clean. */
  stop(): void {
    clearInterval(this.timer);
    this.timer = undefined;
    this.document.removeEventListener('visibilitychange', this.showAgain);
    this.count.set(null);
    this.loaded.set([]);
    this.total.set(0);
    this.status.set(NotificationListStatus.Idle);
    this.latestId = undefined;
  }

  /** The newest page, when the bell opens or a retry is pressed; `quiet` keeps the list on screen while it is read again. */
  loadFirstPage(quiet = false): void {
    if (!quiet) this.status.set(NotificationListStatus.Loading);
    this.readPage(NOTIFICATIONS_CONFIG.firstPage)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: page => this.applyPage(page, []),
        error: () => this.status.set(NotificationListStatus.Failed),
      });
  }

  /** «Більше»: the next page joins the end of the list. */
  loadNextPage(): void {
    const kept = this.loaded();
    const next = Math.floor(kept.length / NOTIFICATIONS_CONFIG.pageSize);
    this.readPage(next)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: page => this.applyPage(page, kept),
        error: () => this.status.set(NotificationListStatus.Failed),
      });
  }

  /** Marks one notification read; the list and the count follow the answer. */
  markRead(notificationId: string): Observable<Notification> {
    return this.http
      .post<Notification>(buildApiPath(NotificationEndpoint.Item, { notificationId }), null)
      .pipe(tap(read => this.replaceRead(read)));
  }

  /** Marks every notification read: no unread count is left. */
  markAllRead(): Observable<void> {
    return this.http
      .post<void>(NotificationEndpoint.ReadAll, null)
      .pipe(tap(() => this.setAllRead()));
  }

  private setAllRead(): void {
    this.count.set(0);
    this.loaded.update(list => list.map(notification => ({ ...notification, read: true })));
  }

  private readPage(page: number): Observable<NotificationPage> {
    const params = new HttpParams().set('page', page).set('size', NOTIFICATIONS_CONFIG.pageSize);
    return this.http.get<NotificationPage>(NotificationEndpoint.List, { params });
  }

  private applyPage(page: NotificationPage, kept: readonly Notification[]): void {
    this.loaded.set([...kept, ...page.items]);
    this.total.set(page.total);
    this.count.set(page.unreadCount);
    this.now.set(new Date());
    this.status.set(NotificationListStatus.Loaded);
  }

  private replaceRead(read: Notification): void {
    const wasUnread = this.loaded().some(item => item.id === read.id && !item.read);
    this.loaded.update(list => list.map(item => (item.id === read.id ? read : item)));
    if (wasUnread) this.count.update(value => Math.max(0, (value ?? 0) - 1));
  }

  private readCountWhenShown(): void {
    if (!this.document.hidden) this.readCount();
  }

  /** One read at a time; a failed read leaves the count as it was and the next tick asks again. */
  private readCount(): void {
    if (this.counting) return;
    this.counting = true;
    this.http
      .get<UnreadNotifications>(NotificationEndpoint.Unread)
      .pipe(
        finalize(() => (this.counting = false)),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe({ next: unread => this.applyCount(unread), error: () => undefined });
  }

  private applyCount(unread: UnreadNotifications): void {
    this.count.set(unread.count);
    this.now.set(new Date());
    const arrived = this.latestId !== undefined && unread.latestId !== this.latestId;
    this.latestId = unread.latestId;
    if (!arrived) return;
    this.arrivalCount.update(value => value + 1);
    if (this.status() === NotificationListStatus.Loaded) this.loadFirstPage(true);
  }
}
