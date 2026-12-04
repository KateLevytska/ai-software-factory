import { GallerySection } from './design-system-texts.ts';
import { SHELL_TEXT } from './shell-texts.ts';

/** The name of the × of a dialog and of a toast (components.md: «Закрити»). */
export const CLOSE_NAME = SHELL_TEXT.closeMenu;

/** The roles a toast announces itself by: done is a status, an error an alert. */
export enum ToastRole {
  Status = 'status',
  Alert = 'alert',
}

/** The width of each ht-dialog variant in px (components.md: 32 rem and 48 rem). */
export const DIALOG_WIDTH_PX = { default: 512, wide: 768 } as const;
export const WIDTH_TOLERANCE_PX = 4;
export const DIALOG_TITLE = 'Заголовок діалогу';
export const DIALOG_CONTENT = 'Вміст діалогу';
export const DIALOG_CANCEL = 'Скасувати';
export const DIALOG_SAVE = 'Зберегти';

export const DIALOG_VARIANTS = [
  { variant: 'default', index: 0 },
  { variant: 'wide', index: 1 },
] as const;

/** Each confirmation of the gallery: its question and its two buttons (the first is the one that closes it without acting). */
export const CONFIRMATIONS = [
  {
    variant: 'default',
    index: 0,
    title: 'Підтвердити бронювання?',
    question: 'Бронювання буде підтверджено, а гість отримає сповіщення.',
    close: 'Скасувати',
    act: 'Підтвердити',
  },
  {
    variant: 'danger',
    index: 1,
    title: 'Скасувати бронювання?',
    question: 'Бронювання буде скасовано. Цю дію не можна відмінити.',
    close: 'Назад',
    act: 'Скасувати',
  },
] as const;

/** Each toast of the gallery with the role it announces itself by. */
export const TOASTS = [
  {
    variant: 'default',
    role: ToastRole.Status,
    title: 'Дякуємо за відгук',
    detail: 'Ваш відгук опубліковано.',
  },
  {
    variant: 'error',
    role: ToastRole.Alert,
    title: 'Не вдалося зберегти',
    detail: 'Повторіть спробу трохи пізніше.',
  },
] as const;

/** Every variant heading of the three sections: what the gallery must show (components.md → Dialogs and toasts). */
export const DIALOG_SECTION_VARIANTS = [
  { section: GallerySection.Dialog, variants: DIALOG_VARIANTS.map(row => row.variant) },
  { section: GallerySection.ConfirmDialog, variants: CONFIRMATIONS.map(row => row.variant) },
  { section: GallerySection.Toast, variants: TOASTS.map(row => row.variant) },
];
