import { HttpClient } from '@angular/common/http';
import { DestroyRef, Injectable, effect, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import type { AppNotification } from '../api/models';
import { SessionStore } from '../auth/session.store';
import { ProductConfigStore } from '../config/product-config';

/** The bell: the unread count, refreshed while someone is signed in, and the latest notifications. */
@Injectable({ providedIn: 'root' })
export class NotificationStore {
  private readonly http = inject(HttpClient);
  private readonly session = inject(SessionStore);
  private readonly config = inject(ProductConfigStore);

  readonly unread = signal(0);
  readonly items = signal<AppNotification[]>([]);
  /** Grows on every new notification, so open screens can reload their data. */
  readonly version = signal(0);
  private timer: ReturnType<typeof setInterval> | null = null;

  constructor() {
    effect(() => {
      this.stop();
      if (this.session.signedIn()) {
        void this.refreshCount();
        this.timer = setInterval(() => void this.refreshCount(), this.config.config.domain.notifications.pollSeconds * 1000);
      } else {
        this.unread.set(0);
        this.items.set([]);
      }
    });
    inject(DestroyRef).onDestroy(() => this.stop());
  }

  private stop(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  async refreshCount(): Promise<void> {
    try {
      const { unreadCount } = await firstValueFrom(this.http.get<{ unreadCount: number }>('/api/notifications/unread-count'));
      if (unreadCount !== this.unread()) this.version.update((value) => value + 1);
      this.unread.set(unreadCount);
    } catch {
      // The next tick tries again; a signed-out session is handled by the interceptor.
    }
  }

  async load(): Promise<void> {
    const { items, unreadCount } = await firstValueFrom(
      this.http.get<{ items: AppNotification[]; unreadCount: number }>('/api/notifications'),
    );
    this.items.set(items);
    this.unread.set(unreadCount);
  }

  async markRead(notification: AppNotification): Promise<void> {
    if (notification.read) return;
    const { unreadCount } = await firstValueFrom(this.http.post<{ unreadCount: number }>(`/api/notifications/${notification.id}/read`, {}));
    this.items.update((items) => items.map((item) => (item.id === notification.id ? { ...item, read: true } : item)));
    this.unread.set(unreadCount);
  }

  async markAllRead(): Promise<void> {
    await firstValueFrom(this.http.post('/api/notifications/read-all', {}));
    this.items.update((items) => items.map((item) => ({ ...item, read: true })));
    this.unread.set(0);
  }
}
