import { ACCOUNT_FIELD_TEXT } from '@shared/models/account-field.constants';
import { CODE_STEP_TEXT } from '@shared/models/code-step.constants';
import { FORM_FAILURE_TEXT } from '@shared/models/form-failure.constants';

/** User-facing text of the sign-in page (FE-TEXT-01, the design's `login.md` §9), in the language of `identity.locale`. */
export const SIGN_IN_TEXT = {
  eyebrow: 'Вхід',
  title: 'З поверненням',
  lead: 'Увійдіть електронною поштою та паролем.',
  noAccount: 'Немає облікового запису?',
  register: ACCOUNT_FIELD_TEXT.register,
  invited: 'Отримали запрошення?',
  accept: ACCOUNT_FIELD_TEXT.accept,
  wrongTitle: 'Невірна пошта або пароль',
  wrongHint: 'Перевірте дані й спробуйте ще раз.',
  attemptsLeft: (attempts: number): string => `Залишилось спроб: ${attempts}`,
  lockedTitle: 'Вхід тимчасово заблоковано',
  lockedNoTime: 'Забагато невдалих спроб. Спробуйте трохи пізніше.',
  locked: (minutes: number): string =>
    `Забагато невдалих спроб. Спробуйте знову через ${minutes} хв.`,
  failedTitle: 'Не вдалося увійти',
  failedText: FORM_FAILURE_TEXT.kept,
  codeTitle: CODE_STEP_TEXT.title,
  codeLead: 'Щоб увійти, введіть код із листа.',
  unconfirmedTitle: 'Пошту ще не підтверджено',
  unconfirmedText: 'Ми надіслали код, щойно ви зареєструвалися.',
  backToSignIn: ACCOUNT_FIELD_TEXT.backToSignIn,
} as const;
