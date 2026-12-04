import { HttpStatusCode } from '@angular/common/http';
import { RuleId } from '@core/config/rule-id.enum';
import type { FailureTexts } from '@core/errors/failure-texts.model';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { ACCOUNT_FIELD_TEXT } from '@shared/models/account-field.constants';
import { COMMON_TEXT } from '@shared/models/common-text.constants';
import { DialogVariant } from '@shared/models/dialog-variant.enum';
import { AccountErrorKind } from '@shared/validators/account-error-kind.enum';
import { ACCOUNT_ERROR_TEXT } from '@shared/validators/account-validation.constants';
import { BookingStep } from './booking-step.enum';

/** Texts of the room's dialog and of the booking it makes (FE-TEXT-01), in the language of `identity.locale`. */
export const ROOM_BOOKING_TEXT = {
  book: COMMON_TEXT.book,
  details: 'Докладніше',
  close: COMMON_TEXT.close,
  back: COMMON_TEXT.back,
  search: COMMON_TEXT.search,
  retry: COMMON_TEXT.retry,
  home: COMMON_TEXT.home,
  register: ACCOUNT_FIELD_TEXT.register,
  signIn: ACCOUNT_FIELD_TEXT.signIn,
  bookings: COMMON_TEXT.bookings,
  signInTitle: 'Увійдіть, щоб забронювати',
  signInHint:
    'Бронювати можуть лише гості з обліковим записом. Після входу чи реєстрації ви повернетеся до цього готелю з тими самими датами й гостями.',
  phoneTitle: ACCOUNT_ERROR_TEXT[AccountErrorKind.PhoneRequired],
  phoneHint: 'Готель зателефонує вам, якщо знадобиться уточнити бронювання.',
  phone: COMMON_TEXT.phone,
  phoneExample: COMMON_TEXT.phoneExample,
  takenTitle: 'Номер зайнято',
  taken: (room: string): string => `Номер «${room}» щойно забронював інший гість`,
  takenHint: 'Ми оновимо вільні номери на ваші дати — оберіть інший.',
  failedTitle: 'Не вдалося забронювати',
  failedAlert: 'Бронювання не створено',
  failedHint: 'Перевірте з’єднання й повторіть спробу. Дати й гості збережено.',
  guestsFailedHint: 'У цьому номері не поміститься стільки гостей. Змініть кількість гостей.',
  datesFailedHint: `Бронювання можливе на дати до ${PRODUCT_CONFIG.domain.stay.windowDays} днів наперед, не довше ніж ${PRODUCT_CONFIG.domain.stay.maxNights} ночей. Змініть дати.`,
  refusedHint: 'Ці дати або кількість гостей не підходять. Закрийте вікно й змініть пошук.',
  bookedTitle: COMMON_TEXT.bookingCreated,
  bookedAlert: 'Чекаємо на відповідь готелю',
  bookedHint:
    'Готель підтвердить бронювання або зателефонує вам. Ми повідомимо вас у застосунку й листом.',
} as const;

/** The width of the dialog at each step: the room's is wide (its photos beside its facts), the questions and answers are narrow. */
export const ROOM_DIALOG_SIZE: Record<BookingStep, DialogVariant> = {
  [BookingStep.Room]: DialogVariant.Wide,
  [BookingStep.Details]: DialogVariant.Wide,
  [BookingStep.SignIn]: DialogVariant.Default,
  [BookingStep.Phone]: DialogVariant.Default,
  [BookingStep.Taken]: DialogVariant.Default,
  [BookingStep.Failed]: DialogVariant.Default,
  [BookingStep.Refused]: DialogVariant.Default,
  [BookingStep.Booked]: DialogVariant.Default,
};

/** The heading of each step that is not the room itself. */
export const ROOM_DIALOG_TITLE: Partial<Record<BookingStep, string>> = {
  [BookingStep.SignIn]: ROOM_BOOKING_TEXT.signInTitle,
  [BookingStep.Phone]: ROOM_BOOKING_TEXT.phoneTitle,
  [BookingStep.Taken]: ROOM_BOOKING_TEXT.takenTitle,
  [BookingStep.Failed]: ROOM_BOOKING_TEXT.failedTitle,
  [BookingStep.Refused]: ROOM_BOOKING_TEXT.failedTitle,
  [BookingStep.Booked]: ROOM_BOOKING_TEXT.bookedTitle,
};

/** What a failed booking says by the rule the API named, else the status, else in general (FE-ERR-05). */
export const BOOKING_FAILURE_TEXTS: FailureTexts = {
  byRule: {
    [RuleId.BkgInv002]: ROOM_BOOKING_TEXT.guestsFailedHint,
    [RuleId.BkgInv003]: ROOM_BOOKING_TEXT.datesFailedHint,
  },
  byStatus: { [HttpStatusCode.UnprocessableEntity]: ROOM_BOOKING_TEXT.refusedHint },
  fallback: ROOM_BOOKING_TEXT.failedHint,
};
