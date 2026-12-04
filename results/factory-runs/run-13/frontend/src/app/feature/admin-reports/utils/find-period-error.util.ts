import type { StayRange } from '@shared/models/stay-range.model';
import { toIsoDate } from '@shared/utils/to-iso-date.util';
import { ADMIN_REPORTS_TEXT } from '../models/admin-reports.constants';
import { PeriodErrorKind } from '../models/period-error-kind.enum';

/** The period the API refused, and the field it named. */
export interface RefusedPeriod {
  readonly from: string;
  readonly to: string;
  readonly field: string;
}

/**
 * Why the period cannot be asked, in the app's words (DEF-FLD-09): none chosen, the end before the
 * start, the end after today, or the API's refusal while the field still holds the refused period.
 */
export function findPeriodError(
  period: StayRange | null,
  today: Date,
  refused: RefusedPeriod | null
): { kind: PeriodErrorKind; message: string } | null {
  if (period === null) {
    return { kind: PeriodErrorKind.Required, message: ADMIN_REPORTS_TEXT.periodRequired };
  }
  if (period.checkIn > period.checkOut) {
    return { kind: PeriodErrorKind.Order, message: ADMIN_REPORTS_TEXT.periodOrder };
  }
  if (period.checkOut > toIsoDate(today)) {
    return { kind: PeriodErrorKind.Future, message: ADMIN_REPORTS_TEXT.periodFuture };
  }
  if (refused?.from === period.checkIn && refused.to === period.checkOut) {
    const kind = refused.field === 'from' ? PeriodErrorKind.Order : PeriodErrorKind.Future;
    return {
      kind,
      message:
        kind === PeriodErrorKind.Order
          ? ADMIN_REPORTS_TEXT.periodOrder
          : ADMIN_REPORTS_TEXT.periodFuture,
    };
  }
  return null;
}
