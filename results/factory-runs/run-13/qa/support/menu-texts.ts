import { GallerySection } from './design-system-texts.ts';
import { PRODUCT_CONFIG } from './product.ts';

/** The variants and states of each section, as the headings of its gallery region name them (components.md). */
export const MENU_SECTION_VARIANTS = [
  { section: GallerySection.Header, variants: ['відвідувач', 'користувач'] },
  { section: GallerySection.NavLink, variants: ['поточна сторінка', 'default'] },
  { section: GallerySection.LinkButton, variants: ['primary', 'secondary', 'danger'] },
  { section: GallerySection.UserMenu, variants: ['закрите'] },
  { section: GallerySection.UserMenuPanel, variants: ['default', 'inline'] },
  { section: GallerySection.MobileMenu, variants: ['default', 'drawer'] },
] as const;

/** The sample person of the gallery's user menu panel and what the panel offers. */
export const USER_PANEL_TEXT = {
  nameWithRole: 'Олена Іваненко (Клієнт)',
  email: 'olena@mail.com',
  profile: 'Мій профіль',
  signOut: 'Вийти',
  inlineGroup: 'Обліковий запис',
  trigger: 'Профіль',
};

export const LINK_BUTTON_NAMES = [
  { variant: 'primary', name: 'Знайти' },
  { variant: 'secondary', name: 'Скасувати' },
  { variant: 'danger', name: 'Видалити' },
] as const;

export const NAV_LINK_NAMES = { current: 'Головна', other: 'Готелі' };

/** Menus the gallery draws open on their own: the default panel of the user menu. A popover the user opens is one more. */
export const SAMPLE_PANEL_COUNT = 1;

const PHONE_WIDTH_PX = 375;
const { fullScreenMaxPx, drawerMaxPx, drawerWidthPercent } = PRODUCT_CONFIG.ui.menu;
export const DRAWER_WIDTH_PERCENT = drawerWidthPercent;

/** Narrow screens where the menu fills the whole window: a phone and the widest one of this variant. */
export const FULL_SCREEN_WIDTHS = [PHONE_WIDTH_PX, fullScreenMaxPx];
/** Wider screens where the menu is a drawer: the narrowest and the widest one of this variant. */
export const DRAWER_WIDTHS = [fullScreenMaxPx + 1, drawerMaxPx];
/** The first width where the header shows its items instead of the menu button. */
export const NAV_MIN_WIDTH = drawerMaxPx + 1;
/** One width of each variant where the page behind the menu is tested for scrolling. */
export const SCROLL_WIDTHS = [PHONE_WIDTH_PX, fullScreenMaxPx + 1];
