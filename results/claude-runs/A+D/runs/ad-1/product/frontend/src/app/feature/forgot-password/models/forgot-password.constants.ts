import { COMMON_TEXT, FIELD_TEXT } from '@shared/models/field-texts.constants';

/** User-facing text of the password reset page (FE-TEXT-01). */
export const FORGOT_PASSWORD_TEXT = {
  eyebrow: 'Відновлення доступу',
  title: COMMON_TEXT.newPassword,
  lead: 'Введіть e-mail облікового запису — ми надішлемо код.',
  email: FIELD_TEXT.email,
  send: COMMON_TEXT.send,
  sent: (email: string) => `Якщо ${email} має обліковий запис, ми надіслали на нього код.`,
  code: FIELD_TEXT.code,
  password: COMMON_TEXT.newPassword,
  confirmPassword: FIELD_TEXT.confirmPassword,
  save: COMMON_TEXT.save,
  done: 'Пароль змінено. Увійдіть з новим паролем.',
  back: 'Повернутися до входу',
  failure: 'Не вдалося змінити пароль: код невірний або застарів.',
} as const;
