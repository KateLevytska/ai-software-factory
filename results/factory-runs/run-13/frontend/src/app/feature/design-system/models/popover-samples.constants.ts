import { PRICE_FILTER_TEXT } from '@shared/ui/price-filter/price-filter.constants';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { DeskAction } from '@shared/api/generated/api-models';
import { DESK_ACTION_WORDS } from '@shared/models/booking-words.constants';
import { MenuAction } from '@shared/models/menu-action.model';

/** Texts of the popovers' samples (FE-TEXT-01), in the language of `identity.locale`. */
export const POPOVER_SAMPLE_TEXT = {
  inline: 'на місці',
  popup: 'над сторінкою',
  open: 'відкрита',
  withCount: 'є непрочитані',
  none: 'немає непрочитаних',
  unknown: 'кількість невідома',
  more: 'Ще',
  menuName: 'Дії з бронюванням',
  trigger: 'Ціна',
  popoverName: PRICE_FILTER_TEXT.label,
  content: 'Вміст панелі',
} as const;

/** The actions a menu sample shows, as the template does: an ordinary one and the one that destroys. */
export const MENU_SAMPLE_ACTIONS: readonly MenuAction[] = [
  {
    key: 'call',
    label: DESK_ACTION_WORDS[DeskAction.RequestCall],
    icon: PRODUCT_CONFIG.brand.icons['phone-call'].primeIcon,
  },
  { key: 'reject', label: DESK_ACTION_WORDS[DeskAction.Reject], icon: 'ban', danger: true },
];

/** The unread count of each bell sample: some unread, none, and not known yet. */
export const BELL_SAMPLES = [
  { name: POPOVER_SAMPLE_TEXT.withCount, unreadCount: 3 },
  { name: POPOVER_SAMPLE_TEXT.none, unreadCount: 0 },
  { name: POPOVER_SAMPLE_TEXT.unknown, unreadCount: null },
] as const;
