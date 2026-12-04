import { COMMON_TEXT, FIELD_TEXT } from '@shared/models/field-texts.constants';
import { BOOKING_FORMS } from '@shared/models/stay-texts.constants';
import { STAY_CHANGE_TEXT } from '@shared/ui/stay-change-dialog/stay-change-dialog.constants';
import { choosePlural } from '@shared/utils/choose-plural.util';
import { DeskAction } from './desk-action.enum';

const GUEST_KIND_TEXT = { customer: 'Клієнт', visitor: 'Відвідувач' } as const;

/** User-facing text of the front desk (FE-TEXT-01). */
export const RECEPTION_TEXT = {
  greeting: (name: string, role: string) => `Вітаємо, ${name} (${role})`,
  found: (count: number, period: string | null) =>
    period
      ? `${choosePlural(count, BOOKING_FORMS)} на ${period}`
      : choosePlural(count, BOOKING_FORMS),
  create: 'Створити бронювання',
  loading: 'Завантажуємо бронювання',
  empty: 'Бронювань за цими умовами немає.',
  failed: COMMON_TEXT.bookingsFailed,
  retry: COMMON_TEXT.retry,
  failedAction: 'Не вдалося виконати дію. Оновіть сторінку й спробуйте ще раз.',
  stateChanged: 'Стан бронювання вже змінився. Список оновлено.',
  taken: 'Цей номер на ці дати вже зайнято. Оберіть інший.',
  tooLate: 'Змінити чи скасувати це бронювання вже не можна.',
  notFound: 'Це бронювання не знайдено серед бронювань ваших готелів.',
  done: {
    [DeskAction.Confirm]: 'Бронювання підтверджено.',
    [DeskAction.RequestCall]: 'Позначено: потрібно зателефонувати гостю.',
    [DeskAction.Reject]: 'Бронювання відхилено.',
    [DeskAction.Change]: 'Бронювання змінено.',
    [DeskAction.Cancel]: COMMON_TEXT.bookingCancelled,
  },
  created: 'Бронювання створено й підтверджено.',
  changeTitle: 'Зміна бронювання',
  back: COMMON_TEXT.back,
} as const;

/** Each action's one word and what its confirmation asks (DEF-UI-14). */
export const DESK_ACTION_TEXT: Readonly<
  Record<DeskAction, { label: string; header: string; message: string }>
> = {
  [DeskAction.Confirm]: {
    label: COMMON_TEXT.confirm,
    header: 'Підтвердити бронювання?',
    message: 'Гість отримає сповіщення, що бронювання підтверджено.',
  },
  [DeskAction.RequestCall]: {
    label: 'Зателефонувати',
    header: 'Потрібно зателефонувати гостю?',
    message: 'Бронювання чекатиме на дзвінок, а гість отримає сповіщення.',
  },
  [DeskAction.Reject]: {
    label: 'Відхилити',
    header: 'Відхилити бронювання',
    message: 'Напишіть причину — гість її побачить.',
  },
  [DeskAction.Change]: {
    label: COMMON_TEXT.change,
    header: 'Змінити бронювання?',
    message: 'Гість отримає сповіщення про нові дати чи номер.',
  },
  [DeskAction.Cancel]: {
    label: COMMON_TEXT.cancel,
    header: COMMON_TEXT.cancelBookingQuestion,
    message: 'Номер звільниться, а гість отримає сповіщення.',
  },
};

/** The words of a booking's card. */
export const DESK_CARD_TEXT = {
  customer: (name: string) => `${GUEST_KIND_TEXT.customer} ${name}`,
  visitor: (name: string) => `${GUEST_KIND_TEXT.visitor} ${name}`,
  moreActions: 'Інші дії',
  details: COMMON_TEXT.details,
} as const;

/** The words of the filters. */
export const DESK_FILTER_TEXT = {
  hotel: STAY_CHANGE_TEXT.hotel,
  anyHotel: COMMON_TEXT.allHotels,
  room: STAY_CHANGE_TEXT.room,
  anyRoom: 'Усі номери',
  states: COMMON_TEXT.state,
  search: 'Гість або телефон',
  find: COMMON_TEXT.find,
  reset: COMMON_TEXT.reset,
} as const;

/** The words of the reject dialog. */
export const REJECT_TEXT = {
  reason: 'Причина',
  required: 'Напишіть причину.',
  tooLong: (most: number) => `Не більше ${most} символів.`,
  close: RECEPTION_TEXT.back,
} as const;

/** The words of the new booking's dialog (BKG-DESK-001). */
export const CREATE_TEXT = {
  title: RECEPTION_TEXT.create,
  whom: 'Для кого',
  kinds: GUEST_KIND_TEXT,
  firstName: FIELD_TEXT.firstName,
  lastName: FIELD_TEXT.lastName,
  phone: FIELD_TEXT.phone,
  email: 'E-mail клієнта',
  emailHint: 'Клієнт має бути зареєстрований із цим e-mail.',
  unknownCustomer: 'Клієнта з таким e-mail не знайдено.',
  hotel: DESK_FILTER_TEXT.hotel,
  stay: STAY_CHANGE_TEXT.stay,
  guests: COMMON_TEXT.guests,
  room: STAY_CHANGE_TEXT.room,
  chooseRoom: STAY_CHANGE_TEXT.chooseRoom,
  noRooms: STAY_CHANGE_TEXT.noRooms,
  save: 'Створити',
  close: RECEPTION_TEXT.back,
  failed: 'Не вдалося створити бронювання.',
} as const;
