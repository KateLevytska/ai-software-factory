import { LAYOUT_LINKS } from '@core/layout/layout.config';
import { UserRole } from '@core/auth/user-role.enum';
import { LAYOUT_TEXT, ROLE_LABELS } from '@core/layout/layout.constants';
import { AppRoute } from '@core/routing/app-route.enum';
import { ButtonVariant } from '@shared/models/button-variant.enum';
import { MobileMenuVariant } from '@shared/models/mobile-menu-variant.enum';
import { UserMenuPanelVariant } from '@shared/models/user-menu-panel-variant.enum';
import { BUTTON_SAMPLE_ICON, BUTTON_SAMPLE_LABEL, HOTELS_LABEL } from './design-system.constants';

/** Texts of the menus' samples (FE-TEXT-01), in the language of `identity.locale`. */
export const MENU_SAMPLE_TEXT = {
  visitor: 'відвідувач',
  signedIn: 'користувач',
  default: 'default',
  current: 'поточна сторінка',
  closed: 'закрите',
} as const;

/** The signed-in user a sample shows: a name, a role in words and an e-mail (DEF-DS-06). */
export const MENU_SAMPLE_USER = {
  fullName: 'Олена Іваненко',
  role: ROLE_LABELS[UserRole.Customer],
  email: 'olena@mail.com',
} as const;

/**
 * The items of the menu a sample shows: the first is the current page — it links to the gallery's own
 * route, where the samples are drawn, so the router marks it `aria-current="page"` — and the second
 * is another page.
 */
export const MENU_SAMPLE_ITEMS = [
  { label: LAYOUT_TEXT.home, link: ['/', AppRoute.DesignSystem] },
  { label: HOTELS_LABEL, link: LAYOUT_LINKS.home },
] as const;

/** The variants of `ht-link-button`, each with the words and the icon of the button of that look. */
export const LINK_BUTTON_SAMPLES = [
  {
    variant: ButtonVariant.Primary,
    label: BUTTON_SAMPLE_LABEL[ButtonVariant.Primary],
    iconName: BUTTON_SAMPLE_ICON[ButtonVariant.Primary],
  },
  {
    variant: ButtonVariant.Secondary,
    label: BUTTON_SAMPLE_LABEL[ButtonVariant.Secondary],
    iconName: BUTTON_SAMPLE_ICON[ButtonVariant.Text],
  },
  {
    variant: ButtonVariant.Danger,
    label: BUTTON_SAMPLE_LABEL[ButtonVariant.Danger],
    iconName: BUTTON_SAMPLE_ICON[ButtonVariant.Danger],
  },
] as const;

/** The variants of `ht-user-menu-panel` and of `ht-mobile-menu`, in the order of the design. */
export const USER_MENU_PANEL_SAMPLES = [
  UserMenuPanelVariant.Default,
  UserMenuPanelVariant.Inline,
] as const;
export const MOBILE_MENU_SAMPLES = [MobileMenuVariant.Default, MobileMenuVariant.Drawer] as const;
