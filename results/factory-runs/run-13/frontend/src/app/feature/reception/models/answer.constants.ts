import { HttpStatusCode } from '@angular/common/http';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { RuleId } from '@core/config/rule-id.enum';
import type { FailureTexts } from '@core/errors/failure-texts.model';
import { NOTIFICATION_ANSWER_WORDS } from '@core/notifications/notifications.constants';
import { DeskAction, NotificationType } from '@shared/api/generated/api-models';
import { COMMON_TEXT } from '@shared/models/common-text.constants';
import { DESK_TEXT } from '@shared/models/desk.constants';
import type { AnswerAction, ConfirmationAction, DeskCardViewModel } from './desk.model';
import { DeskEndpoint } from './desk-endpoint.enum';

/** The question before confirming or asking for a call (FE-TEXT-01), in the language of `identity.locale`. */
export interface ConfirmationWords {
  readonly title: string;
  readonly question: (card: DeskCardViewModel) => string;
  readonly confirm: string;
  /** The second button when the action is itself a cancellation: «Назад», so the two never read alike (DEF-UI-14). */
  readonly back?: string;
  /** The action ends something: its button is in the danger look. */
  readonly destructive?: boolean;
}

/** What a done answer says in its toast. */
export interface DoneWords {
  readonly title: string;
  readonly detail: (card: DeskCardViewModel) => string;
}

/** The confirmation of each action that has no form of its own; a rejection asks in its dialog with the reason. */
export const CONFIRMATION_WORDS: Record<ConfirmationAction, ConfirmationWords> = {
  [DeskAction.Confirm]: {
    title: DESK_TEXT.confirmTitle,
    question: card =>
      `Бронювання ${card.guestName} на ${card.dates}, ${card.room}, буде підтверджено. Клієнт отримає сповіщення.`,
    confirm: COMMON_TEXT.confirm,
  },
  [DeskAction.RequestCall]: {
    title: 'Попросити зателефонувати?',
    question: card =>
      `Бронювання ${card.guestName} отримає стан «Потрібен дзвінок», а клієнт — сповіщення, що готель просить зателефонувати.`,
    confirm: 'Попросити',
  },
  [DeskAction.Cancel]: {
    title: COMMON_TEXT.cancelBookingTitle,
    question: card =>
      `Бронювання ${card.guestName} на ${card.dates} буде скасовано, а номер звільниться. ${card.guestNotified ? 'Клієнт отримає сповіщення. ' : ''}Цю дію не можна відмінити.`,
    confirm: COMMON_TEXT.cancel,
    back: COMMON_TEXT.back,
    destructive: true,
  },
};

/** What each answer says once it is done. */
export const ANSWER_DONE: Record<AnswerAction, DoneWords> = {
  [DeskAction.Confirm]: {
    title: NOTIFICATION_ANSWER_WORDS[NotificationType.BookingConfirmed],
    detail: card => `Клієнт ${card.guestName} отримає сповіщення.`,
  },
  [DeskAction.RequestCall]: {
    title: 'Клієнта просять зателефонувати',
    detail: card => `Бронювання ${card.guestName} чекає на дзвінок.`,
  },
  [DeskAction.Reject]: {
    title: NOTIFICATION_ANSWER_WORDS[NotificationType.BookingRejected],
    detail: card => `Клієнт ${card.guestName} побачить причину.`,
  },
  [DeskAction.Cancel]: {
    title: COMMON_TEXT.bookingCancelled,
    detail: card => `Номер ${card.room} вільний на ці дати.`,
  },
};

/** The API's path of each answer. */
export const ANSWER_ENDPOINTS: Record<AnswerAction, DeskEndpoint> = {
  [DeskAction.Confirm]: DeskEndpoint.Confirm,
  [DeskAction.RequestCall]: DeskEndpoint.RequestCall,
  [DeskAction.Reject]: DeskEndpoint.Reject,
  [DeskAction.Cancel]: DeskEndpoint.Cancel,
};

/** Texts of a failed or refused answer (FE-ERR-05). */
export const ANSWER_TEXT = {
  changedTitle: 'Бронювання вже змінилося',
  changed: 'Хтось відповів на нього раніше. Показано його поточний стан.',
  failedTitle: 'Не вдалося надіслати відповідь',
  failed: "Бронювання не змінено. Перевірте з'єднання й повторіть спробу.",
  gone: 'Такого бронювання вже немає серед ваших.',
  windowClosed: `До заїзду менше ${PRODUCT_CONFIG.domain.stay.changeWindowHours} год або стан бронювання змінився: його вже не можна змінити чи скасувати.`,
} as const;

export const ANSWER_FAILURE_TEXTS: FailureTexts = {
  byRule: { [RuleId.BkgLc002]: ANSWER_TEXT.windowClosed },
  byStatus: {
    [HttpStatusCode.Conflict]: ANSWER_TEXT.changed,
    [HttpStatusCode.NotFound]: ANSWER_TEXT.gone,
  },
  fallback: ANSWER_TEXT.failed,
};
