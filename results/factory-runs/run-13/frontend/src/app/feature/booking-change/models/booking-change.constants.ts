import { PRODUCT_CONFIG } from '@core/config/product.config';
import { COMMON_TEXT } from '@shared/models/common-text.constants';
import { CHANGE_FORM_TEXT } from '@shared/models/change-form.constants';
import type { ChangeStepWords } from '@shared/models/change-step-words.model';
import { ChangeStep } from '@shared/models/change-step.enum';

/** What the customer's change form says (FE-TEXT-01), in the language of `identity.locale`. */
export const BOOKING_CHANGE_TEXT = {
  ...CHANGE_FORM_TEXT,
  cities: COMMON_TEXT.city,
  hotel: COMMON_TEXT.hotel,
  loadingChoices: 'Завантажуємо варіанти',
  notFoundHint: 'Такого бронювання немає серед ваших. Відкрийте його зі списку.',
  windowClosedHint: `До заїзду менше ${PRODUCT_CONFIG.domain.stay.changeWindowHours} год або стан бронювання змінився. Зверніться до готелю.`,
  noticeTitle: 'Готель відповість знову',
  notice: 'Після зміни бронювання чекатиме на підтвердження готелю.',
  confirmQuestion: (price: string) =>
    `Нові значення замінять поточні, а готель відповість на бронювання знову. Нова вартість — ${price}.`,
  noHotelsTitle: 'Немає вільних готелів',
  noHotels: (city: string) =>
    `У місті ${city} немає готелів із вільними номерами на ці дати й для цієї кількості гостей. Змініть дати, гостей або місто.`,
  savedHint: 'Готель відповість на нього знову — ми повідомимо вас.',
  takenHint: 'Оберіть інший із вільних на ваші дати.',
} as const;

/** The step's title, its closed hint and the accessible name of its «Змінити» (the names say which step they open). */
export const CHANGE_STEP_TEXT: Record<ChangeStep, ChangeStepWords> = {
  [ChangeStep.City]: { title: COMMON_TEXT.city, waits: '', changeName: 'Змінити місто' },
  [ChangeStep.Stay]: {
    title: CHANGE_FORM_TEXT.stayTitle,
    waits: 'Відкриється, коли ви оберете місто',
    changeName: CHANGE_FORM_TEXT.stayChange,
  },
  [ChangeStep.Hotel]: {
    title: COMMON_TEXT.hotel,
    waits: CHANGE_FORM_TEXT.afterStay,
    changeName: COMMON_TEXT.editHotel,
  },
  [ChangeStep.Room]: {
    title: CHANGE_FORM_TEXT.roomTitle,
    waits: 'Відкриється, коли ви оберете готель',
    changeName: CHANGE_FORM_TEXT.roomChange,
  },
};
