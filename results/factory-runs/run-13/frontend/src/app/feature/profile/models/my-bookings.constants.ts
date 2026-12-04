import type { FailureTexts } from '@core/errors/failure-texts.model';
import { BookingTab } from '@shared/api/generated/api-models';
import { REVIEW_FORM_TEXT } from '@shared/models/review-form-text.constants';
import { COMMON_TEXT } from '@shared/models/common-text.constants';
import { DIALOG_TEXT } from '@shared/ui/dialog/dialog.constants';

/** What the customer's bookings say (FE-TEXT-01), in the language of `identity.locale`. */
export const MY_BOOKINGS_TEXT = {
  title: COMMON_TEXT.myBookings,
  details: COMMON_TEXT.details,
  detailsHeading: 'Деталі бронювання',
  /** «Деталі Forest Lodge»: the card's button says which booking it opens. */
  detailsOf: (hotelName: string) => `Деталі ${hotelName}`,
  change: COMMON_TEXT.edit,
  /** «Змінити Forest Lodge». */
  changeOf: (hotelName: string) => `${COMMON_TEXT.edit} ${hotelName}`,
  cancel: COMMON_TEXT.cancel,
  /** «Скасувати Forest Lodge». */
  cancelOf: (hotelName: string) => `${COMMON_TEXT.cancel} ${hotelName}`,
  /** The question before a cancellation: «Назад» closes it, «Скасувати» acts (DEF-UI-14). */
  cancelTitle: COMMON_TEXT.cancelBookingTitle,
  cancelQuestion: (hotelName: string, dates: string) =>
    `Бронювання в «${hotelName}» на ${dates} буде скасовано, а номер стане вільним для інших гостей.`,
  cancelBack: COMMON_TEXT.back,
  cancelled: COMMON_TEXT.bookingCancelled,
  cancelledHint: 'Воно тепер у вкладці «Скасовані».',
  cancelFailed: 'Не вдалося скасувати бронювання. Спробуйте ще раз.',
  cancelWindowClosed: 'Бронювання вже не можна скасувати: до заїзду лишилося замало часу.',
  /** «Бронювання в «Forest Lodge»». */
  detailsTitle: (hotelName: string) => `Бронювання в «${hotelName}»`,
  close: DIALOG_TEXT.close,
  retry: COMMON_TEXT.retry,
  hotels: COMMON_TEXT.hotels,
  loadFailedTitle: COMMON_TEXT.bookingsLoadFailed,
  loadFailedHint: COMMON_TEXT.checkConnection,
  notFoundTitle: COMMON_TEXT.bookingNotFound,
  notFoundAlert: 'Такого бронювання немає серед ваших',
  notFoundHint: 'Перевірте посилання або відкрийте бронювання зі списку.',
  rejectedTitle: 'Готель відхилив бронювання',
  /** «Причина: на ці дати номер закрито на ремонт». */
  reason: (reason: string) => `Причина: ${reason}`,
} as const;

/** What an empty tab says: its heading and what comes into it. */
export const MY_BOOKINGS_EMPTY_TEXT: Record<BookingTab, { title: string; hint: string }> = {
  [BookingTab.Upcoming]: {
    title: 'Майбутніх бронювань немає',
    hint: 'Оберіть готель і заброньуйте номер — бронювання з’явиться тут.',
  },
  [BookingTab.Past]: {
    title: 'Минулих бронювань немає',
    hint: 'Тут з’являться бронювання, проживання за якими вже закінчилося.',
  },
  [BookingTab.Cancelled]: {
    title: 'Скасованих бронювань немає',
    hint: 'Тут з’являться бронювання, які ви скасували або які відхилив готель.',
  },
};

/** Why the list could not be read: one text for the connection and the server (FE-ERR-05). */
export const MY_BOOKINGS_LOAD_FAILURE_TEXTS: FailureTexts = {
  fallback: MY_BOOKINGS_TEXT.loadFailedHint,
};

/** What the review of a completed stay says (UC-11, FE-TEXT-01), in the language of `identity.locale`. */
export const REVIEW_TEXT = {
  /** The card's action: one word; its name says which hotel. */
  action: 'Відгук',
  actionOf: (hotelName: string) => `Відгук про ${hotelName}`,
  title: 'Ваш відгук',
  rating: REVIEW_FORM_TEXT.rating,
  comment: REVIEW_FORM_TEXT.comment,
  limitHint: 'Досягнуто межі — коментар не може бути довшим',
  apology: REVIEW_FORM_TEXT.apology,
  send: COMMON_TEXT.send,
  cancel: COMMON_TEXT.cancel,
  close: COMMON_TEXT.close,
  commentTooLong: 'Коментар задовгий — скоротіть його.',
  failedTitle: 'Відгук не надіслано',
  failedHint: 'Перевірте з’єднання й повторіть спробу. Зірки й коментар збережено.',
  conflictHeading: 'Відгук залишити не можна',
  conflictTitle: 'Для цього бронювання відгук уже залишено',
  conflictHint: 'Один відгук на проживання; ми оновили бронювання.',
  thanks: REVIEW_FORM_TEXT.thanks,
  thanksHint: (hotelName: string) => `Ваш відгук про «${hotelName}» опубліковано.`,
} as const;
