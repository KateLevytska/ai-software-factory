import { DeskAnswer } from './desk-answers.ts';
import { PRODUCT_CONFIG } from './product.ts';

/** The ways a person closes the question of an answer without answering (DEF-UI-14). */
export enum CloseWay {
  Cancel = 'the «Скасувати» button',
  Cross = 'the cross in the question’s corner',
  Escape = 'the Escape key',
  Outside = 'a press beside the question',
}

/** How one answer is asked for and put to the receptionist (screens/reception-booking.md → Text). */
export interface AnswerForm {
  answer: DeskAnswer;
  /** The item of the card's «Ще» menu that opens the question; none when a button of the card does. */
  menuItem: string | null;
  title: string;
  /** The button of the question that sends the answer. */
  action: string;
}

/** The title of the toast that tells a confirmation or a rejection was sent (screens/reception-booking.md → Text). */
export const ANSWER_TOASTS = {
  confirmed: 'Бронювання підтверджено',
  rejected: 'Бронювання відхилено',
};

export const ANSWER_FORMS: Record<DeskAnswer, AnswerForm> = {
  [DeskAnswer.Confirm]: {
    answer: DeskAnswer.Confirm,
    menuItem: null,
    title: 'Підтвердити бронювання?',
    action: 'Підтвердити',
  },
  [DeskAnswer.RequestCall]: {
    answer: DeskAnswer.RequestCall,
    menuItem: 'Попросити зателефонувати',
    title: 'Попросити зателефонувати?',
    action: 'Попросити',
  },
  [DeskAnswer.Reject]: {
    answer: DeskAnswer.Reject,
    menuItem: 'Відхилити з причиною',
    title: 'Відхилити бронювання?',
    action: 'Відхилити',
  },
};

export const DESK_ANSWER_TEXT = {
  confirmButton: 'Підтвердити',
  /** The card's menu trigger, named «Інші дії» by the approved design (the product may add words after it). */
  moreButton: /інші дії/i,
  cancel: 'Скасувати',
  reasonLabel: 'Причина відмови',
  conflictTitle: 'Бронювання вже змінилося',
  /** What a touched, empty reason field says (the limit is the product's). */
  reasonError: `Вкажіть причину — до ${PRODUCT_CONFIG.fields.longTextMaxLength} символів`,
};

export const REJECT_FORM = ANSWER_FORMS[DeskAnswer.Reject];

/** The most characters a rejection's reason may have (`fields.longTextMaxLength`). */
export const MAX_REASON_CHARS = PRODUCT_CONFIG.fields.longTextMaxLength;
