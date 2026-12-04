import { ChangeDetectionStrategy, Component, inject, viewChild } from '@angular/core';
import { Router } from '@angular/router';
import { Popover } from 'primeng/popover';
import type { AppNotification } from '../core/api/models';
import { SessionStore } from '../core/auth/session.store';
import { formatInstant } from '../core/format/format';
import { NotificationStore } from '../core/notifications/notification.store';
import { Icon } from './icon';

/** The bell with the unread count; it opens the latest notifications. */
@Component({
  selector: 'ht-notification-bell',
  imports: [Popover, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button
      type="button"
      class="hover:bg-mist relative inline-flex h-10 w-10 items-center justify-center"
      [attr.aria-label]="store.unread() ? 'Сповіщення: непрочитаних ' + store.unread() : 'Сповіщення'"
      data-testid="bell"
      (click)="toggle($event)"
    >
      <ht-icon name="bell" />
      @if (store.unread()) {
        <span
          class="bg-ink text-paper absolute top-1 right-1 flex h-4 min-w-4 items-center justify-center px-1 text-[10px] leading-none font-bold"
          data-testid="bell-count"
          >{{ store.unread() > 99 ? '99+' : store.unread() }}</span
        >
      }
    </button>
    <p-popover #panel [style]="{ width: 'min(24rem, calc(100vw - 2rem))' }">
      <div class="border-line flex items-center justify-between border-b pb-2">
        <h2 class="text-sm font-bold">Сповіщення</h2>
        @if (store.unread()) {
          <button type="button" class="yc-btn-ghost yc-btn-sm" (click)="store.markAllRead()">Прочитати всі</button>
        }
      </div>
      <ul class="max-h-96 overflow-y-auto" aria-live="polite">
        @for (item of store.items(); track item.id) {
          <li>
            <button
              type="button"
              class="border-line hover:bg-mist block w-full border-b px-1 py-3 text-left"
              [class.font-semibold]="!item.read"
              (click)="open(item)"
            >
              <span class="flex items-start gap-2">
                @if (!item.read) {
                  <span class="bg-ink mt-1.5 h-2 w-2 flex-none" aria-label="Нове"></span>
                }
                <span>
                  <span class="block text-sm">{{ item.title }}</span>
                  <span class="text-muted mt-0.5 block text-xs font-normal">{{ item.body }}</span>
                  <span class="text-muted mt-1 block text-[11px] font-normal">{{ when(item.createdAt) }}</span>
                </span>
              </span>
            </button>
          </li>
        } @empty {
          <li class="text-muted py-6 text-center text-sm">Сповіщень поки немає</li>
        }
      </ul>
    </p-popover>
  `,
})
export class NotificationBell {
  protected readonly store = inject(NotificationStore);
  private readonly session = inject(SessionStore);
  private readonly router = inject(Router);
  private readonly panel = viewChild.required<Popover>('panel');
  protected readonly when = formatInstant;

  protected async toggle(event: Event): Promise<void> {
    this.panel().toggle(event);
    await this.store.load();
  }

  protected async open(item: AppNotification): Promise<void> {
    await this.store.markRead(item);
    this.panel().hide();
    const role = this.session.role();
    if (role === 'customer') await this.router.navigate(['/profile/bookings'], { fragment: `booking-${item.bookingId}` });
    else if (role === 'receptionist') await this.router.navigate(['/desk'], { queryParams: { booking: item.bookingId } });
  }
}
