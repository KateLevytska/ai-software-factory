import { PRODUCT_CONFIG } from '@core/config/product.config';
import { ACCOUNT_FIELD_TEXT } from '@shared/models/account-field.constants';
import type { AlertNotice } from '@shared/models/alert-notice.model';
import { AlertVariant } from '@shared/models/alert-variant.enum';
import { PasswordResetStep } from './password-reset-step.enum';
import { CODE_STEP_TEXT } from '@shared/models/code-step.constants';
import { COMMON_TEXT } from '@shared/models/common-text.constants';
import { FORM_FAILURE_TEXT } from '@shared/models/form-failure.constants';

/**
 * User-facing text of the password reset page (FE-TEXT-01, the design's `password-reset.html`), in the
 * language of `identity.locale`. The words never say whether an e-mail has an account (AC-2).
 */
export const PASSWORD_RESET_TEXT = {
  eyebrow: 'Відновлення пароля',
  emailTitle: ACCOUNT_FIELD_TEXT.forgotPassword,
  emailLead: 'Вкажіть пошту — надішлемо код для відновлення.',
  send: COMMON_TEXT.send,
  save: COMMON_TEXT.save,
  sendFailedTitle: CODE_STEP_TEXT.resendFailedTitle,
  sendFailedText: "Запит не виконано. Перевірте з'єднання й спробуйте ще раз — пошту збережено.",
  codeTitle: 'Введіть код і пароль',
  codeLead: 'Введіть код із листа та придумайте новий пароль.',
  codeHint: (email: string): string =>
    `Якщо для ${email} є обліковий запис, ми надіслали код із ${PRODUCT_CONFIG.accounts.confirmationCodeDigits} цифр`,
  resentTitle: CODE_STEP_TEXT.resentTitle,
  resent: (email: string): string =>
    `Якщо для ${email} є обліковий запис, лист із новим кодом уже в дорозі. Попередній код більше не діє.`,
  resendFailedTitle: CODE_STEP_TEXT.resendFailedTitle,
  resendFailedText: CODE_STEP_TEXT.failed,
  saveFailedTitle: 'Не вдалося змінити пароль',
  saveFailedText: FORM_FAILURE_TEXT.kept,
  doneTitle: ACCOUNT_FIELD_TEXT.passwordChanged,
  doneLead: 'Тепер можна увійти з новим паролем.',
  doneAlertTitle: COMMON_TEXT.done,
  doneAlert: 'Пароль оновлено. Усі попередні сеанси завершено.',
  backToSignIn: ACCOUNT_FIELD_TEXT.backToSignIn,
  signIn: ACCOUNT_FIELD_TEXT.signIn,
} as const;

/** The heading and the lead of each step: the page's `h1` and the line under it. */
export const PASSWORD_RESET_HEADINGS: Record<
  PasswordResetStep,
  { readonly title: string; readonly lead: string }
> = {
  [PasswordResetStep.Email]: {
    title: PASSWORD_RESET_TEXT.emailTitle,
    lead: PASSWORD_RESET_TEXT.emailLead,
  },
  [PasswordResetStep.Code]: {
    title: PASSWORD_RESET_TEXT.codeTitle,
    lead: PASSWORD_RESET_TEXT.codeLead,
  },
  [PasswordResetStep.Done]: {
    title: PASSWORD_RESET_TEXT.doneTitle,
    lead: PASSWORD_RESET_TEXT.doneLead,
  },
};

/** The message of the last step: the password is changed and every earlier session is over. */
export const PASSWORD_RESET_DONE_NOTICE: AlertNotice = {
  variant: AlertVariant.Info,
  title: PASSWORD_RESET_TEXT.doneAlertTitle,
  text: PASSWORD_RESET_TEXT.doneAlert,
};
