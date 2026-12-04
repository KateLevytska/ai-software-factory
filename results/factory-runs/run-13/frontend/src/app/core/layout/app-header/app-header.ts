import { formatFullName } from '@shared/utils/format-full-name.util';
import { Component, computed, input, output, signal } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { NOTIFIED_ROLES } from '@core/auth/auth.constants';
import { ButtonVariant } from '@shared/models/button-variant.enum';
import { MENU_TEXT } from '@shared/models/menu.constants';
import { UserMenuPanelVariant } from '@shared/models/user-menu-panel-variant.enum';
import { Header } from '@shared/ui/header/header';
import { Icon } from '@shared/ui/icon/icon';
import { LinkButton } from '@shared/ui/link-button/link-button';
import { MobileMenu } from '@shared/ui/mobile-menu/mobile-menu';
import { NavLink } from '@shared/ui/nav-link/nav-link';
import { NAV_LINK_ACTIVE_OPTIONS } from '@shared/ui/nav-link/nav-link.constants';
import { UserMenu } from '@shared/ui/user-menu/user-menu';
import { UserMenuPanel } from '@shared/ui/user-menu-panel/user-menu-panel';
import { HeaderNotifications } from '../header-notifications/header-notifications';
import { HeaderUser } from '../models/header-user.model';
import { LAYOUT_LINKS } from '../layout.config';
import { NAV_ITEMS } from '../layout.constants';
import { listVisibleNavItems } from '../list-visible-nav-items.util';

/**
 * The header of the shell: the design system's `ht-header` with the menu of the user's role, a
 * visitor's «Увійти» or the signed-in user's menu, and the mobile menu the header's button opens.
 * The user's data comes in (the session task binds it); signing out goes out.
 */
@Component({
  selector: 'ht-app-header',
  imports: [
    Header,
    HeaderNotifications,
    Icon,
    LinkButton,
    MobileMenu,
    NavLink,
    RouterLink,
    RouterLinkActive,
    UserMenu,
    UserMenuPanel,
  ],
  templateUrl: './app-header.html',
  host: { class: 'contents' },
})
export class AppHeader {
  /** The signed-in user; null for a visitor. */
  readonly user = input<HeaderUser | null>(null);
  readonly signedOut = output<void>();

  protected readonly text = MENU_TEXT;
  protected readonly links = LAYOUT_LINKS;
  protected readonly activeOptions = NAV_LINK_ACTIVE_OPTIONS;
  protected readonly secondary = ButtonVariant.Secondary;
  protected readonly primary = ButtonVariant.Primary;
  protected readonly inlinePanel = UserMenuPanelVariant.Inline;
  protected readonly menuOpen = signal(false);
  /** The menu the user may use: the items of everyone and those of their role. */
  protected readonly navItems = computed(() =>
    listVisibleNavItems(NAV_ITEMS, this.user()?.role ?? null)
  );
  /** Only a role the product notifies has the bell (BKG-NTF-001): a visitor and an admin have none. */
  protected readonly receivesNotifications = computed(() => {
    const role = this.user()?.role;
    return role !== undefined && NOTIFIED_ROLES.includes(role);
  });
  protected readonly fullName = computed(() => {
    const user = this.user();
    return user ? formatFullName(user) : '';
  });

  protected openMenu(): void {
    this.menuOpen.set(true);
  }

  protected signOut(): void {
    this.menuOpen.set(false);
    this.signedOut.emit();
  }
}
