import { Component, input, model, output } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { ButtonDirective } from 'primeng/button';
import { Drawer } from 'primeng/drawer';
import { BrandLogo } from '../brand-logo/brand-logo';
import { HeaderUser } from '../models/header-user.model';
import { LAYOUT_LINKS } from '../layout.config';
import { LAYOUT_TEXT } from '../layout.constants';
import { NavItem } from '../models/nav-item.model';
import { Icon } from '@shared/ui/icon/icon';

/**
 * The menu of narrow and medium screens (reference: reference-frontend's header; DEF-UI-03), shown below the
 * header's \`nav\` breakpoint: a PrimeNG Drawer that slides in from the right edge over a dimming
 * mask — the whole screen on phones, a side panel `max-w-drawer` (`ui.menu.drawerWidthPercent`)
 * on medium screens (the theme's `drawer:` breakpoint). It keeps the focus inside,
 * closes on Escape, on the mask or its × and stops the page from scrolling; the logo, the
 * signed-in user, the menu and, at the bottom, sign-in or the profile and sign-out.
 */
@Component({
  selector: '__prefix__-mobile-menu',
  imports: [Icon, RouterLink, RouterLinkActive, ButtonDirective, Drawer, BrandLogo],
  templateUrl: './mobile-menu.html',
})
export class MobileMenu {
  readonly open = model(false);
  readonly navItems = input.required<readonly NavItem[]>();
  readonly user = input<HeaderUser | null>(null);
  readonly signedOut = output<void>();

  protected readonly text = LAYOUT_TEXT;
  protected readonly links = LAYOUT_LINKS;

  protected close(): void {
    this.open.set(false);
  }

  protected signOut(): void {
    this.close();
    this.signedOut.emit();
  }
}
