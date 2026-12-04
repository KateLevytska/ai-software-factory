import { PRODUCT_CONFIG } from '@core/config/product.config';
import { COMMON_TEXT } from './common-text.constants';

/** Texts of the code step of an e-mail (`ht-code-step`, `ht-email-code-form`; FE-TEXT-01), in the language of `identity.locale`. */
export const CODE_STEP_TEXT = {
  title: 'Підтвердіть пошту',
  label: 'Код із листа',
  hint: (email: string): string =>
    `Код з ${PRODUCT_CONFIG.accounts.confirmationCodeDigits} цифр надіслано на ${email}`,
  submit: COMMON_TEXT.confirm,
  question: 'Не отримали лист?',
  resend: COMMON_TEXT.retry,
  resendName: 'Повторити надсилання коду',
  resentTitle: 'Новий код надіслано',
  resent: (email: string): string =>
    `Лист із новим кодом надіслано на ${email}. Попередній код більше не діє.`,
  confirmFailedTitle: 'Не вдалося підтвердити пошту',
  resendFailedTitle: 'Не вдалося надіслати код',
  failed: "Запит не виконано. Перевірте з'єднання й спробуйте ще раз.",
} as const;
