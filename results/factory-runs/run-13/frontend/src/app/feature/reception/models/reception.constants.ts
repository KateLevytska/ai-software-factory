import { HttpStatusCode } from '@angular/common/http';
import type { FailureTexts } from '@core/errors/failure-texts.model';
import { UserRole } from '@core/auth/user-role.enum';
import { ROLE_LABELS } from '@core/layout/layout.constants';
import { BookingStatus, DeskAction, GuestKind } from '@shared/api/generated/api-models';
import { BOOKING_STATE_WORDS } from '@shared/models/booking-words.constants';
import { ButtonVariant } from '@shared/models/button-variant.enum';
import { COMMON_TEXT } from '@shared/models/common-text.constants';
import type { PluralWords } from '@shared/models/plural-words.model';
import { DATE_RANGE_TEXT } from '@shared/ui/date-range-field/date-range-field.constants';

/** «бронювання», «бронювань» by the plural category of the count (FE-TEXT-01), in the language of `identity.locale`. */
export const BOOKING_WORDS: PluralWords = {
  zero: 'бронювань',
  one: 'бронювання',
  two: 'бронювання',
  few: 'бронювання',
  many: 'бронювань',
  other: 'бронювання',
};

/** Texts of the front desk's list (FE-TEXT-01), in the language of `identity.locale`. */
export const RECEPTION_TEXT = {
  greeting: (name: string, role: string): string => `Вітаємо, ${name} (${role})`,
  dates: DATE_RANGE_TEXT.placeholder,
  create: 'Створити',
  countOnPeriod: (bookings: string, period: string): string => `${bookings} на ${period}`,
  opened: 'Бронювання зі сповіщення',
  openedAll: 'Усі',
  emptyTitle: 'Бронювань не знайдено',
  emptyHint: "Змініть період, номер, стан або ім'я гостя — і спробуйте ще раз.",
  reset: COMMON_TEXT.reset,
  errorTitle: COMMON_TEXT.bookingsLoadFailed,
  errorHint: COMMON_TEXT.checkConnection,
  notFound:
    'Такого бронювання, готелю чи номера немає серед ваших — змініть фільтр і натисніть «Знайти».',
  filterRefused: 'Фільтр задано неправильно — перевірте період і натисніть «Знайти».',
  retry: COMMON_TEXT.retry,
  more: 'Ще',
  moreOf: (guest: string): string => `Ще: інші дії, ${guest}`,
  menuName: 'Інші дії',
  actionOf: (action: string, guest: string): string => `${action}: ${guest}`,
  visitor: 'Відвідувач',
  hotelsFailed: 'Не вдалося завантажити ваші готелі й номери — оновіть сторінку, щоб обрати їх',
} as const;

/** The guest's kind in words (FE-CQ-02): a customer is the role of the same name. */
export const GUEST_KIND_TEXT: Record<GuestKind, string> = {
  [GuestKind.Customer]: ROLE_LABELS[UserRole.Customer],
  [GuestKind.Visitor]: RECEPTION_TEXT.visitor,
};

/** The states a receptionist filters by, in the order of a booking's life. */
export const STATE_OPTIONS = Object.values(BookingStatus).map(status => ({
  value: status,
  label: BOOKING_STATE_WORDS[status],
}));

/** The look of each action as a button (the design's table of actions by state). */
export const ACTION_VARIANTS: Record<DeskAction, ButtonVariant> = {
  [DeskAction.Confirm]: ButtonVariant.Primary,
  [DeskAction.Change]: ButtonVariant.Secondary,
  [DeskAction.Cancel]: ButtonVariant.Danger,
  [DeskAction.RequestCall]: ButtonVariant.Secondary,
  [DeskAction.Reject]: ButtonVariant.Secondary,
};

/** The pictogram of an action that has a row in «Ще»; a button of the card needs none. */
export const MENU_PICTOGRAMS: Partial<Record<DeskAction, string>> = {
  [DeskAction.RequestCall]: 'phone',
  [DeskAction.Reject]: 'ban',
  [DeskAction.Cancel]: 'times',
};

/** What the page says when the bookings cannot be read: by status, else the connection (FE-ERR-05). */
export const LOAD_FAILURE_TEXTS: FailureTexts = {
  byStatus: {
    [HttpStatusCode.NotFound]: RECEPTION_TEXT.notFound,
    [HttpStatusCode.UnprocessableEntity]: RECEPTION_TEXT.filterRefused,
  },
  fallback: RECEPTION_TEXT.errorHint,
};
