import { PRODUCT_CONFIG } from '@core/config/product.config';
import { ACCOUNT_FIELD_TEXT } from '@shared/models/account-field.constants';
import { FORM_FAILURE_TEXT } from '@shared/models/form-failure.constants';

/** User-facing text of the invitation page (FE-TEXT-01, the design's `invitation.html`), in the language of `identity.locale`. */
export const INVITATION_TEXT = {
  eyebrow: 'Запрошення',
  title: 'Прийміть запрошення',
  lead: "Введіть пошту й код із листа та задайте ім'я й пароль.",
  failedTitle: 'Не вдалося прийняти запрошення',
  failedText: FORM_FAILURE_TEXT.kept,
  backToSignIn: ACCOUNT_FIELD_TEXT.backToSignIn,
} as const;

/** User-facing text of the invitation form (FE-TEXT-01). */
export const INVITATION_FORM_TEXT = {
  emailLabel: ACCOUNT_FIELD_TEXT.email,
  emailHint: ACCOUNT_FIELD_TEXT.emailHint,
  codeHint: `Код із листа-запрошення, ${PRODUCT_CONFIG.accounts.confirmationCodeDigits} цифр`,
  submit: ACCOUNT_FIELD_TEXT.accept,
} as const;
