import { Component, signal } from '@angular/core';
import { ButtonVariant } from '@shared/models/button-variant.enum';
import { MENU_TEXT } from '@shared/models/menu.constants';
import { Header } from '@shared/ui/header/header';
import { Icon } from '@shared/ui/icon/icon';
import { LinkButton } from '@shared/ui/link-button/link-button';
import { MobileMenu } from '@shared/ui/mobile-menu/mobile-menu';
import { NavLink } from '@shared/ui/nav-link/nav-link';
import { UserMenu } from '@shared/ui/user-menu/user-menu';
import { UserMenuPanel } from '@shared/ui/user-menu-panel/user-menu-panel';
import {
  LINK_BUTTON_SAMPLES,
  MENU_SAMPLE_ITEMS,
  MENU_SAMPLE_TEXT,
  MENU_SAMPLE_USER,
  MOBILE_MENU_SAMPLES,
  USER_MENU_PANEL_SAMPLES,
} from '../../models/menu-samples.constants';
import { GalleryCell } from '../gallery-cell/gallery-cell';
import { GallerySection } from '../gallery-section/gallery-section';

/**
 * The gallery of the header and its menus: `ht-header` for a visitor and for a signed-in user,
 * `ht-nav-link`, `ht-link-button` in its three variants, `ht-user-menu`, `ht-user-menu-panel` in both
 * variants and `ht-mobile-menu` in both variants, each drawn where it is.
 */
@Component({
  selector: 'ht-menus-gallery',
  imports: [
    GalleryCell,
    GallerySection,
    Header,
    Icon,
    LinkButton,
    MobileMenu,
    NavLink,
    UserMenu,
    UserMenuPanel,
  ],
  templateUrl: './menus-gallery.html',
  host: { class: 'contents' },
})
export class MenusGallery {
  protected readonly text = MENU_SAMPLE_TEXT;
  protected readonly menuText = MENU_TEXT;
  protected readonly user = MENU_SAMPLE_USER;
  protected readonly items = MENU_SAMPLE_ITEMS;
  protected readonly linkButtons = LINK_BUTTON_SAMPLES;
  protected readonly panels = USER_MENU_PANEL_SAMPLES;
  protected readonly menus = MOBILE_MENU_SAMPLES;
  protected readonly secondary = ButtonVariant.Secondary;
  protected readonly link = ['/'];
  /** The samples of the mobile menu stay open: they are drawn, not used. */
  protected readonly open = signal(true);
}
