import { GallerySection } from './design-system-texts.ts';

/** The words of the menu sample of the gallery (components.md: a «⋯» menu of actions, the destroying one last). */
export const MENU_TEXT = {
  name: 'Дії з бронюванням',
  trigger: 'Ще',
  actions: ['Попросити зателефонувати', 'Відхилити з причиною'],
  inlineVariant: 'на місці',
  popupVariant: 'над сторінкою',
} as const;

/** The popover sample of the gallery: it is drawn open under its trigger, and its range is wrong (`invalid`). */
export const POPOVER_TEXT = {
  name: 'Ціна за ніч',
  trigger: 'Ціна',
  content: 'Вміст панелі',
  variant: 'відкрита',
} as const;

/** Each bell sample: what its button is named (one sentence, components.md). */
export const BELL_SAMPLES = [
  { variant: 'є непрочитані', name: 'Сповіщення, непрочитаних: 3' },
  { variant: 'немає непрочитаних', name: 'Сповіщення, непрочитаних: 0' },
  { variant: 'кількість невідома', name: 'Сповіщення' },
] as const;

/** The popup button of a bell says what it opens: a dialog. */
export const BELL_POPUP = 'dialog';

/** Every variant heading of the three sections F-13 adds to the gallery (components.md → Overlays, Notifications). */
export const POPOVER_SECTION_VARIANTS = [
  { section: GallerySection.Menu, variants: [MENU_TEXT.inlineVariant, MENU_TEXT.popupVariant] },
  { section: GallerySection.Popover, variants: [POPOVER_TEXT.variant] },
  { section: GallerySection.NotificationBell, variants: BELL_SAMPLES.map(row => row.variant) },
];

/** The unread count the first bell sample shows as its badge. */
export const BELL_UNREAD_COUNT = '3';
