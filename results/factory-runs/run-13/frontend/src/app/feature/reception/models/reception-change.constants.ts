import { PRODUCT_CONFIG } from '@core/config/product.config';
import { CHANGE_FORM_TEXT } from '@shared/models/change-form.constants';
import type { ChangeFlow, ChangeFlowText } from '@shared/models/change-flow.model';
import { ChangeStep } from '@shared/models/change-step.enum';

/** What the front desk's change form says differently from the customer's (FE-TEXT-01), in the language of `identity.locale`. */
export const RECEPTION_CHANGE_TEXT: ChangeFlowText = {
  notFoundHint: 'Такого бронювання немає серед бронювань ваших готелів. Відкрийте його зі списку.',
  windowClosedHint: `До заїзду менше ${PRODUCT_CONFIG.domain.stay.changeWindowHours} год або стан бронювання змінився.`,
  noticeTitle: 'Стан бронювання не зміниться',
  notice: 'Клієнт отримає сповіщення про зміну.',
  confirmQuestion: price =>
    `Нові значення замінять поточні, стан бронювання не зміниться. Нова вартість — ${price}.`,
  savedHint: 'Стан бронювання не змінився.',
  takenHint: 'Оберіть інший із вільних на ці дати.',
};

/** The steps' headings, closed hints and accessible names: the hotel is fixed, so only the stay and the room are asked. */
export const RECEPTION_CHANGE_STEP_TEXT: ChangeFlow['stepText'] = {
  [ChangeStep.Stay]: {
    title: CHANGE_FORM_TEXT.stayTitle,
    waits: '',
    changeName: CHANGE_FORM_TEXT.stayChange,
  },
  [ChangeStep.Room]: {
    title: CHANGE_FORM_TEXT.roomTitle,
    waits: CHANGE_FORM_TEXT.afterStay,
    changeName: CHANGE_FORM_TEXT.roomChange,
  },
};

/** «Бронювання Ірина Коваль у «Forest Lodge», 10 груд. – 13 груд.»: the lead of the form names the guest. */
export const buildDeskChangeLead = (guestName: string, hotelName: string, dates: string): string =>
  `Бронювання ${guestName} у «${hotelName}», ${dates}`;
