import { FIELD_TEXT } from '@shared/models/field-texts.constants';

/** User-facing text of the sign-in page (FE-TEXT-01). */
export const LOGIN_TEXT = {
  eyebrow: 'Ласкаво просимо',
  title: 'Вхід',
  email: FIELD_TEXT.email,
  password: FIELD_TEXT.password,
  submit: FIELD_TEXT.signIn,
  noAccount: 'Немає облікового запису?',
  register: FIELD_TEXT.register,
  forgot: 'Забули пароль?',
  invitation: 'Маєте запрошення від готелю?',
  failure: 'Не вдалося увійти. Спробуйте ще раз.',
} as const;
