import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { Drawer } from 'primeng/drawer';
import { Toast } from 'primeng/toast';
import { ConfirmDialog } from 'primeng/confirmdialog';
import type { Role } from './core/api/models';
import { apiFile } from './core/api/api.interceptor';
import { SessionStore } from './core/auth/session.store';
import { ROLE_LABELS } from './core/format/format';
import { Icon } from './shared/icon';
import { Logo } from './shared/logo';
import { NotificationBell } from './shared/notification-bell';

interface NavLink {
  path: string;
  label: string;
}

const NAV: Record<Role | 'guest', NavLink[]> = {
  guest: [{ path: '/hotels', label: 'Готелі' }],
  customer: [
    { path: '/hotels', label: 'Готелі' },
    { path: '/profile/bookings', label: 'Мої бронювання' },
  ],
  receptionist: [{ path: '/desk', label: 'Рецепція' }],
  admin: [
    { path: '/admin/staff', label: 'Працівники' },
    { path: '/admin/hotels', label: 'Готелі та номери' },
    { path: '/admin/reports', label: 'Звіти' },
  ],
};

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, Drawer, Toast, ConfirmDialog, Icon, Logo, NotificationBell],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <a href="#main" class="bg-ink text-paper sr-only z-50 px-4 py-2 focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >Перейти до вмісту</a
    >
    <header class="yc-blur border-line bg-paper/95 sticky top-0 z-40 border-b">
      <div class="yc-container flex h-16 items-center gap-6">
        <ht-logo />
        <nav class="hidden flex-1 items-center gap-1 md:flex" aria-label="Головне меню">
          @for (link of links(); track link.path) {
            <a
              [routerLink]="link.path"
              routerLinkActive="!border-ink"
              class="hover:border-line border-b-2 border-transparent px-3 py-5 text-sm font-medium"
              >{{ link.label }}</a
            >
          }
        </nav>
        <div class="ml-auto flex items-center gap-1">
          @if (session.user(); as user) {
            <ht-notification-bell />
            <a
              routerLink="/profile"
              class="hover:bg-mist hidden items-center gap-2 px-2 py-1 sm:flex"
              data-testid="profile-link"
              [attr.aria-label]="'Профіль: ' + user.firstName + ' ' + user.lastName"
            >
              @if (photo(); as src) {
                <img [src]="src" alt="" class="h-8 w-8 object-cover" />
              } @else {
                <span class="bg-ink text-paper flex h-8 w-8 items-center justify-center text-xs font-bold">{{ initials() }}</span>
              }
              <span class="text-left leading-tight">
                <span class="block text-sm font-semibold">{{ user.firstName }}</span>
                <span class="text-muted block text-[11px]">{{ roleLabel() }}</span>
              </span>
            </a>
            <button type="button" class="yc-btn-ghost hidden md:inline-flex" (click)="session.logout()">
              <ht-icon name="sign-out" size="1rem" />Вийти
            </button>
          } @else {
            <a routerLink="/login" class="yc-btn-outline yc-btn-sm hidden sm:inline-flex">Увійти</a>
            <a routerLink="/register" class="yc-btn yc-btn-sm hidden sm:inline-flex">Реєстрація</a>
          }
          <button
            type="button"
            class="hover:bg-mist inline-flex h-10 w-10 items-center justify-center md:hidden"
            aria-label="Відкрити меню"
            (click)="menuOpen.set(true)"
          >
            <ht-icon name="bars" />
          </button>
        </div>
      </div>
    </header>

    @defer (when menuOpen()) {
      <p-drawer [visible]="menuOpen()" (visibleChange)="menuOpen.set($event)" position="right" header="Меню">
        <nav class="flex flex-col" aria-label="Меню">
          @for (link of links(); track link.path) {
            <a [routerLink]="link.path" class="border-line border-b py-3 font-medium" (click)="menuOpen.set(false)">{{ link.label }}</a>
          }
          @if (session.user()) {
            <a routerLink="/profile" class="border-line border-b py-3 font-medium" (click)="menuOpen.set(false)">Профіль</a>
            <button type="button" class="py-3 text-left font-medium" (click)="menuOpen.set(false); session.logout()">Вийти</button>
          } @else {
            <a routerLink="/login" class="border-line border-b py-3 font-medium" (click)="menuOpen.set(false)">Увійти</a>
            <a routerLink="/register" class="py-3 font-medium" (click)="menuOpen.set(false)">Реєстрація</a>
          }
        </nav>
      </p-drawer>
    }

    <main id="main" class="min-h-[calc(100dvh-8rem)]">
      <router-outlet />
    </main>

    <footer class="border-line border-t">
      <div class="yc-container text-muted flex flex-col gap-2 py-6 text-xs sm:flex-row sm:items-center sm:justify-between">
        <span>© {{ year }} YourChoice. Готелі мережі YourChoice.</span>
        <span>Ціни в гривнях (₴). Дати — за часом готелю.</span>
      </div>
    </footer>

    @defer (on idle) {
      <p-toast position="top-right" />
      <p-confirmdialog [style]="{ width: 'min(28rem, calc(100vw - 2rem))' }" />
    }
  `,
})
export class App {
  protected readonly session = inject(SessionStore);
  protected readonly menuOpen = signal(false);
  protected readonly year = new Date().getFullYear();

  protected readonly links = computed(() => NAV[this.session.role() ?? 'guest']);
  protected readonly roleLabel = computed(() => {
    const role = this.session.role();
    return role ? ROLE_LABELS[role] : '';
  });
  protected readonly initials = computed(() => {
    const user = this.session.user();
    return user ? `${user.firstName[0] ?? ''}${user.lastName[0] ?? ''}`.toUpperCase() : '';
  });
  protected readonly photo = computed(() => apiFile(this.session.user()?.photoUrl));
}
