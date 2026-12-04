import { BookingStatus, DeskAction } from '@shared/api/generated/api-models';
import { BadgeVariant } from './badge-variant.enum';
import { COMMON_TEXT } from './common-text.constants';

/** The state of a booking in words (BKG-LC-001): the badge never shows colour alone. */
export const BOOKING_STATE_WORDS: Record<BookingStatus, string> = {
  [BookingStatus.Requested]: 'Очікує підтвердження',
  [BookingStatus.NeedsCall]: 'Потрібен дзвінок',
  [BookingStatus.Confirmed]: 'Підтверджено',
  [BookingStatus.InProgress]: 'Триває проживання',
  [BookingStatus.Completed]: 'Завершено',
  [BookingStatus.Cancelled]: 'Скасовано',
  [BookingStatus.Rejected]: 'Відхилено',
};

/** The badge that draws each state of a booking (BKG-LC-001). */
export const BOOKING_STATE_BADGES: Record<BookingStatus, BadgeVariant> = {
  [BookingStatus.Requested]: BadgeVariant.Warning,
  [BookingStatus.NeedsCall]: BadgeVariant.Warning,
  [BookingStatus.Confirmed]: BadgeVariant.Success,
  [BookingStatus.InProgress]: BadgeVariant.Info,
  [BookingStatus.Completed]: BadgeVariant.Default,
  [BookingStatus.Cancelled]: BadgeVariant.Default,
  [BookingStatus.Rejected]: BadgeVariant.Danger,
};

/** What the front desk does to a booking, in words (DEF-UI-14: one word on a button, except the rows of «Ще»). */
export const DESK_ACTION_WORDS: Record<DeskAction, string> = {
  [DeskAction.Confirm]: COMMON_TEXT.confirm,
  [DeskAction.Change]: COMMON_TEXT.edit,
  [DeskAction.Cancel]: COMMON_TEXT.cancel,
  [DeskAction.RequestCall]: 'Попросити зателефонувати',
  [DeskAction.Reject]: 'Відхилити з причиною',
};
