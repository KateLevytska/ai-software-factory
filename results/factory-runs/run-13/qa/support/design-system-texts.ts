import { PRODUCT_CONFIG } from './product.ts';

/** The sections of the gallery at /design-system: one per component, named as its tag. */
export enum GallerySection {
  Icon = 'ht-icon',
  Button = 'ht-button',
  Badge = 'ht-badge',
  TextField = 'ht-text-field',
  MaskedField = 'ht-password-field',
  TextArea = 'ht-text-area',
  Checkbox = 'ht-checkbox',
  Stepper = 'ht-stepper-field',
  NumberField = 'ht-number-field',
  CodeField = 'ht-code-field',
  Rating = 'ht-rating-field',
  Requirements = 'ht-password-requirements',
  Strength = 'ht-password-strength',
  Footer = 'ht-footer',
  Page = 'ht-page',
  PhotoBackdrop = 'ht-photo-backdrop',
  Breadcrumbs = 'ht-breadcrumbs',
  Photo = 'ht-photo',
  Header = 'ht-header',
  NavLink = 'ht-nav-link',
  LinkButton = 'ht-link-button',
  UserMenu = 'ht-user-menu',
  UserMenuPanel = 'ht-user-menu-panel',
  MobileMenu = 'ht-mobile-menu',
  Tabs = 'ht-tabs',
  Pager = 'ht-pager',
  DataTable = 'ht-data-table',
  SearchPanel = 'ht-search-panel',
  FilterBar = 'ht-filter-bar',
  EmptyState = 'ht-empty-state',
  ErrorState = 'ht-error-state',
  Preloader = 'ht-preloader',
  SkeletonCard = 'ht-skeleton-card',
  Dialog = 'ht-dialog',
  ConfirmDialog = 'ht-confirm-dialog',
  Toast = 'ht-toast',
  PhotoViewer = 'ht-photo-viewer',
  PhotoGallery = 'ht-photo-gallery',
  PhotosQueue = 'ht-photos-queue',
  Menu = 'ht-menu',
  Popover = 'ht-popover',
  NotificationBell = 'ht-notification-bell',
}

export const GALLERY_HEADING = 'Дизайн-система';

export enum ButtonVariant {
  Primary = 'primary',
  Secondary = 'secondary',
  Danger = 'danger',
  Text = 'text',
  Icon = 'icon',
}

/** Each button variant of the gallery and the name its buttons carry (the icon button's is its aria-label). */
export const BUTTON_VARIANTS = [
  { variant: ButtonVariant.Primary, name: 'Знайти' },
  { variant: ButtonVariant.Secondary, name: 'Скасувати' },
  { variant: ButtonVariant.Danger, name: 'Видалити' },
  { variant: ButtonVariant.Text, name: 'Усі готелі' },
  { variant: ButtonVariant.Icon, name: 'Меню' },
] as const;

export const ICON_NAMES = ['search', 'bars', 'eye', 'eye-slash', 'check', 'times', 'spinner'];

/** The words of the badge variants: neutral, success, warning, danger, info and the count. */
export const BADGE_WORDS = [
  'Не підтверджено',
  'Підтверджено',
  'Потрібен дзвінок',
  'Відхилено',
  'Триває проживання',
  '3',
];

/** The states every field is drawn in, in the gallery's order. */
export const FIELD_STATES = ['empty', 'filled', 'focus', 'error', 'disabled'];

export const FIELD_COMPONENTS = [
  {
    section: GallerySection.TextField,
    label: 'Електронна пошта',
    errorText: 'Вкажіть e-mail у форматі name@domain.ua',
  },
  {
    section: GallerySection.MaskedField,
    label: 'Пароль',
    errorText: `Пароль: ${PRODUCT_CONFIG.accounts.password.minLength}–${PRODUCT_CONFIG.accounts.password.maxLength} символів, велика й мала латинські літери, цифра і спецсимвол`,
  },
  {
    section: GallerySection.TextArea,
    label: 'Коментар',
    errorText: `Коментар — до ${PRODUCT_CONFIG.fields.longTextMaxLength} символів`,
  },
] as const;

export const EMAIL_HINT = 'наприклад, username@domain.com';
export const SHOW_TOGGLE_NAME = 'Показати пароль';
export const HIDE_TOGGLE_NAME = 'Приховати пароль';

/** The text area's visible counter for a number of typed characters. */
export function buildCounter(length: number): string {
  return `${length} / ${PRODUCT_CONFIG.fields.longTextMaxLength}`;
}

/** The label of the masked field (its accessible name). */
export const MASKED_LABEL = 'Пароль';
