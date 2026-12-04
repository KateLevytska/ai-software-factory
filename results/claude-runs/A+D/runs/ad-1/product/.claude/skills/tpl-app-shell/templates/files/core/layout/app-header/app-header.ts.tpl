import { Component, computed, input, output, signal } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { ButtonDirective } from 'primeng/button';
import { BrandLogo } from '../brand-logo/brand-logo';
import { MobileMenu } from '../mobile-menu/mobile-menu';
import { UserMenu } from '../user-menu/user-menu';
import { HeaderSurface } from '../models/header-surface.enum';
import { HeaderUser } from '../models/header-user.model';
import { LAYOUT_CONFIG, LAYOUT_LINKS } from '../layout.config';
import { LAYOUT_TEXT, NAV_ITEMS } from '../layout.constants';
import { listVisibleNavItems } from '../list-visible-nav-items.util';
import { Icon } from '@shared/ui/icon/icon';

/**
 * The header of the shell (reference reference-landing): fixed at the top, the logo, the menu with the
 * active item highlighted (and the items of the user's role), and sign-in for a guest or the user menu once signed in. Narrow screens
 * get a menu button that opens the mobile menu. It turns translucent once the page is scrolled.
 */
@Component({
  selector: '__prefix__-app-header',
  imports: [Icon, RouterLink, RouterLinkActive, ButtonDirective, BrandLogo, MobileMenu, UserMenu],
  templateUrl: './app-header.html',
  host: { '(window:scroll)': 'readScroll()' },
})
export class AppHeader {
  /** The signed-in user; null for a guest. */
  readonly user = input<HeaderUser | null>(null);
  readonly signedOut = output<void>();

  protected readonly text = LAYOUT_TEXT;
  /** The menu the user may use: the items of everyone and those of their role. */
  protected readonly navItems = computed(() => listVisibleNavItems(NAV_ITEMS, this.user()?.role ?? null));
  protected readonly links = LAYOUT_LINKS;
  protected readonly menuOpen = signal(false);
  private readonly scrolled = signal(false);
  protected readonly surface = computed(() =>
    this.scrolled() ? HeaderSurface.Scrolled : HeaderSurface.Top
  );

  protected readScroll(): void {
    this.scrolled.set(window.scrollY > LAYOUT_CONFIG.scrolledFromPx);
  }

  protected openMenu(): void {
    this.menuOpen.set(true);
  }
}
