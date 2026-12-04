import { BookingTab } from '@shared/api/generated/api-models';
import { COMMON_TEXT, FIELD_TEXT } from '@shared/models/field-texts.constants';
import { PhotoProblem } from '@shared/models/photo-problem.enum';
import { ProfileCardTexts } from '@shared/models/profile-card-texts.model';
import { ReviewDialogTexts } from '@shared/models/review-dialog-texts.model';
import { TabOption } from '@shared/models/tab-option.model';
import { PRODUCT_CONFIG } from '@core/config/product.config';

const MEGABYTE = 1_048_576;
const REVIEW_TITLE = 'Ваш відгук';

/** User-facing text of the profile page (FE-TEXT-01). */
export const PROFILE_TEXT = {
  title: COMMON_TEXT.myProfile,
  lead: 'Ваші дані, пароль і бронювання.',
  firstName: FIELD_TEXT.firstName,
  lastName: FIELD_TEXT.lastName,
  phone: FIELD_TEXT.phone,
  phoneHint: 'напр. +380501234567',
  save: COMMON_TEXT.save,
  saved: 'Дані збережено.',
  saveFailed: 'Не вдалося зберегти. Спробуйте ще раз.',
  password: FIELD_TEXT.password,
  change: COMMON_TEXT.change,
  passwordTitle: COMMON_TEXT.newPassword,
  currentPassword: 'Поточний пароль',
  newPassword: COMMON_TEXT.newPassword,
  confirmPassword: FIELD_TEXT.confirmPassword,
  passwordChanged: 'Пароль змінено.',
  wrongCurrent: 'Поточний пароль невірний.',
  email: FIELD_TEXT.email,
  emailTitle: 'Новий e-mail',
  emailLead: 'Ми надішлемо код на нову адресу; e-mail зміниться, щойно ви його введете.',
  sendCode: COMMON_TEXT.send,
  code: FIELD_TEXT.code,
  codeSent: (email: string) => `Код надіслано на ${email}.`,
  confirm: COMMON_TEXT.confirm,
  emailChanged: 'E-mail змінено.',
  emailTaken: 'Цей e-mail уже належить іншому обліковому запису.',
  codeFailure: FIELD_TEXT.codeFailure,
  confirmEmail: 'Підтвердити e-mail',
  photoSaved: 'Фото оновлено.',
  photoFailed: 'Не вдалося оновити фото: оберіть JPG, PNG або WebP.',
  close: COMMON_TEXT.cancel,
  card: {
    changePhoto: COMMON_TEXT.change,
    photoHint: 'JPG, PNG або WebP',
    photoProblems: {
      [PhotoProblem.Type]: 'Оберіть фото у форматі JPG, PNG або WebP.',
      [PhotoProblem.Size]: `Фото до ${PRODUCT_CONFIG.photos.maxUploadBytes / MEGABYTE} МБ — оберіть менше або зменште його.`,
    },
    emailConfirmed: COMMON_TEXT.confirmed,
    emailPending: 'Не підтверджено',
  } satisfies ProfileCardTexts,
} as const;

/** Texts of My bookings. */
export const MY_BOOKINGS_TEXT = {
  title: COMMON_TEXT.myBookings,
  tabs: 'Бронювання за станом',
  empty: 'Тут поки немає бронювань.',
  failed: COMMON_TEXT.bookingsFailed,
  retry: COMMON_TEXT.retry,
  details: COMMON_TEXT.details,
  change: COMMON_TEXT.change,
  cancel: COMMON_TEXT.cancel,
  review: 'Відгук',
  reviewLeft: 'Відгук залишено',
  more: 'Ще',
  detailsTitle: COMMON_TEXT.bookings,
  reason: 'Причина відмови',
  decidedAt: 'Рішення готелю',
  hotelLink: 'Сторінка готелю',
  close: COMMON_TEXT.close,
  changeTitle: 'Змінити бронювання',
  changed: 'Бронювання змінено. Воно знову чекає на підтвердження готелю.',
  changeFailed: 'Не вдалося змінити бронювання.',
  taken: 'Цей номер на ці дати вже зайнятий. Оберіть інший.',
  tooLate: `Змінити чи скасувати бронювання можна до ${PRODUCT_CONFIG.domain.stay.changeWindowHours} годин до заїзду.`,
  cancelTitle: COMMON_TEXT.cancelBookingQuestion,
  cancelMessage: 'Дати стануть вільними для інших гостей.',
  back: COMMON_TEXT.back,
  cancelled: COMMON_TEXT.bookingCancelled,
  changeConfirm: 'Змінити бронювання? Воно знову чекатиме на підтвердження готелю.',
  reviewSent: 'Дякуємо за відгук!',
  reviewFailed: 'Не вдалося надіслати відгук.',
} as const;

export const BOOKING_TABS: readonly TabOption[] = [
  { value: BookingTab.Upcoming, label: 'Майбутні' },
  { value: BookingTab.Past, label: 'Минулі' },
  { value: BookingTab.Cancelled, label: 'Скасовані' },
];

export const REVIEW_TEXT: ReviewDialogTexts = {
  title: REVIEW_TITLE,
  lead: 'Оцініть перебування — зірки й коментар необов’язкові, але потрібне хоча б щось одне.',
  ratingLabel: 'Оцінка',
  ratingOf: (rating, stars) => `${rating}/${stars}`,
  scoreOutOf: `з ${PRODUCT_CONFIG.fields.ratingMax}`,
  lowRatingHint: 'Нам прикро. Розкажіть, що пішло не так, — готель це прочитає.',
  commentLabel: 'Коментар',
  commentPlaceholder: 'Що сподобалося, а що — ні?',
  send: COMMON_TEXT.send,
};
