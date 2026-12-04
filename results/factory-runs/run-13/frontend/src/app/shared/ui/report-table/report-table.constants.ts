import { BookingStatus } from '@shared/api/generated/api-models';
import { BOOKING_STATE_WORDS } from '@shared/models/booking-words.constants';
import { COMMON_TEXT } from '@shared/models/common-text.constants';
import { ReportKind } from '@shared/models/report-kind.enum';

/** The caption and the column headers of each report, in the language of `identity.locale` (FE-TEXT-01). */
export const REPORT_TABLE_TEXT: Record<
  ReportKind,
  { readonly caption: string; readonly columns: readonly string[] }
> = {
  [ReportKind.Staff]: {
    caption: 'Звіт про співробітників',
    columns: [
      COMMON_TEXT.receptionist,
      BOOKING_STATE_WORDS[BookingStatus.Confirmed],
      BOOKING_STATE_WORDS[BookingStatus.Rejected],
      'Попросили зателефонувати',
      'Створено',
    ],
  },
  [ReportKind.Hotels]: {
    caption: 'Звіт про готелі',
    columns: [COMMON_TEXT.hotel, COMMON_TEXT.bookings, 'Ночі', 'Виторг', 'Середня оцінка'],
  },
};
