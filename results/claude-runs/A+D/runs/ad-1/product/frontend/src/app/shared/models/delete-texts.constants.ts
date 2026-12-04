import { HttpStatusCode } from '@angular/common/http';
import { RuleId } from '@core/config/rule-id.enum';
import { FailureTexts } from '@core/errors/failure-texts.model';
import { COMMON_TEXT } from './field-texts.constants';

const STILL_BOOKED = 'Видалити не можна: є бронювання, які ще не завершилися.';

/** What deleting a hotel or a room asks and answers (DEF-UI-14, BKG-RES-003). */
export const DELETE_TEXT = {
  hotelHeader: 'Видалити готель?',
  roomHeader: 'Видалити номер?',
  message: 'Його не буде в пошуку й у формах. Бронювання, що вже минули, збережуть його назву.',
  accept: 'Видалити',
  reject: COMMON_TEXT.cancel,
  hotelDeleted: 'Готель видалено.',
  roomDeleted: 'Номер видалено.',
  failures: {
    fallback: 'Не вдалося видалити. Спробуйте ще раз.',
    byRule: {
      [RuleId.BkgRes003]: STILL_BOOKED,
    },
    byStatus: {
      [HttpStatusCode.Conflict]: STILL_BOOKED,
    },
  } as FailureTexts,
} as const;
