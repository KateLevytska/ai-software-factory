import { Component, DestroyRef, computed, effect, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { ConfirmDialog } from 'primeng/confirmdialog';
import { filter, interval, merge, startWith, switchMap } from 'rxjs';
import { SessionService } from '@core/auth/session-service/session-service';
import { UserRole } from '@core/auth/user-role.enum';
import { NOTIFICATION_BELL_TEXT } from '@core/notifications/notifications.constants';
import { NOTIFICATIONS_CONFIG } from '@core/notifications/notifications.config';
import { NotificationsService } from '@core/notifications/notifications-service/notifications-service';
import { NotificationItem } from '@shared/models/notification-item.model';
import { AppRoute } from '@core/routing/app-route.enum';
import { NotificationBell } from '@shared/ui/notification-bell/notification-bell';
import { AppFooter } from '../app-footer/app-footer';
import { AppHeader } from '../app-header/app-header';
import { HeaderUser } from '../models/header-user.model';
import { ROLE_LABELS } from '../layout.constants';

/** The roles that receive notifications (BKG-NTF-001): an admin has no bell. */
const NOTIFIED_ROLES: readonly UserRole[] = [UserRole.Customer, UserRole.Receptionist];

/** Where a notification about a booking opens it, by the recipient's role. */
const BOOKING_PAGES: Readonly<Partial<Record<UserRole, AppRoute>>> = {
  [UserRole.Customer]: AppRoute.Profile,
  [UserRole.Receptionist]: AppRoute.Reception,
};

/**
 * The shell layout (FE-UI-04): the parent route of the product's screens — the header with the
 * signed-in user and, for the roles that receive notifications, the bell; the page; the footer.
 */
@Component({
  selector: 'ht-shell-layout',
  imports: [RouterOutlet, AppHeader, AppFooter, NotificationBell, ConfirmDialog],
  templateUrl: './shell-layout.html',
  host: { class: 'flex min-h-screen flex-col' },
})
export class ShellLayout {
  private readonly session = inject(SessionService);
  private readonly notifications = inject(NotificationsService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly bellText = NOTIFICATION_BELL_TEXT;
  protected readonly unreadCount = this.notifications.unreadCount;
  protected readonly items = this.notifications.items;
  protected readonly hasMore = this.notifications.hasMore;

  protected readonly user = computed<HeaderUser | null>(() => {
    const me = this.session.user();
    return me
      ? {
          firstName: me.firstName ?? '',
          lastName: me.lastName ?? '',
          email: me.email,
          role: me.role,
          roleLabel: ROLE_LABELS[me.role],
        }
      : null;
  });

  protected readonly showBell = computed(() => {
    const role = this.session.role();
    return role !== null && NOTIFIED_ROLES.includes(role);
  });

  constructor() {
    effect(onCleanup => {
      if (!this.showBell()) return;
      const navigations = this.router.events.pipe(filter(event => event instanceof NavigationEnd));
      const subscription = merge(interval(NOTIFICATIONS_CONFIG.pollIntervalMs), navigations)
        .pipe(
          startWith(0),
          switchMap(() => this.notifications.refreshCount()),
          takeUntilDestroyed(this.destroyRef)
        )
        .subscribe({ error: () => undefined });
      onCleanup(() => subscription.unsubscribe());
    });
  }

  protected loadNotifications(more: boolean): void {
    this.notifications
      .loadPage(more, Date.now())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({ error: () => undefined });
  }

  protected readAll(): void {
    this.notifications
      .markAllRead()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({ error: () => undefined });
  }

  /** Opens the booking a notification names: marks it read, then its page shows that booking. */
  protected openNotification(item: NotificationItem): void {
    const role = this.session.role();
    const page = role ? BOOKING_PAGES[role] : undefined;
    const bookingId = this.notifications.findBookingId(item.id);
    this.notifications
      .markRead(item.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({ error: () => undefined });
    if (page && bookingId)
      void this.router.navigate(['/', page], { queryParams: { booking: bookingId } });
  }

  protected signOut(): void {
    this.notifications.clear();
    this.session.signOut();
  }
}
