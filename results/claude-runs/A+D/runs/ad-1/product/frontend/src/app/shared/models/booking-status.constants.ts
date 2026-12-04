import { COMMON_TEXT } from '@shared/models/field-texts.constants';
import { BookingStatus } from '@shared/api/generated/api-models';

/** A state's tone: colour is never the only signal, the label is always shown (booking-status-display). */
enum StatusTone {
  Info = 'bg-info-soft text-text',
  Success = 'bg-success-soft text-success',
  Warning = 'bg-warning-soft text-text',
  Neutral = 'bg-background text-text-secondary',
  Error = 'bg-danger-soft text-danger',
}

/** Every state of a booking in words and in its tone (BKG-LC-001). */
export const BOOKING_STATUS_LOOK: Readonly<
  Record<BookingStatus, { label: string; tone: StatusTone }>
> = {
  [BookingStatus.Requested]: { label: 'Очікує підтвердження', tone: StatusTone.Info },
  [BookingStatus.Confirmed]: { label: COMMON_TEXT.confirmed, tone: StatusTone.Success },
  [BookingStatus.NeedsCall]: { label: 'Потрібне уточнення', tone: StatusTone.Warning },
  [BookingStatus.InProgress]: { label: 'Проживання триває', tone: StatusTone.Info },
  [BookingStatus.Completed]: { label: 'Завершено', tone: StatusTone.Neutral },
  [BookingStatus.Rejected]: { label: 'Відхилено', tone: StatusTone.Error },
  [BookingStatus.Cancelled]: { label: 'Скасовано', tone: StatusTone.Neutral },
};
