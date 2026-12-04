import { COMMON_TEXT, FIELD_TEXT } from '@shared/models/field-texts.constants';

/** User-facing text of the e-mail confirmation page (FE-TEXT-01). */
export const CONFIRM_EMAIL_TEXT = {
  eyebrow: 'Майже готово',
  title: 'Підтвердіть e-mail',
  lead: (email: string) => `Ми надіслали код на ${email}. Введіть його, щоб підтвердити адресу.`,
  code: FIELD_TEXT.code,
  submit: COMMON_TEXT.confirm,
  resend: FIELD_TEXT.resendCode,
  sent: (email: string) => `Новий код надіслано на ${email}.`,
  later: 'Підтвердити пізніше',
  confirmed: 'E-mail підтверджено.',
  failure: FIELD_TEXT.codeFailure,
} as const;
