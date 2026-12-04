import { COMMON_TEXT, FIELD_TEXT } from '@shared/models/field-texts.constants';

/** User-facing text of the registration page (FE-TEXT-01). */
export const REGISTER_TEXT = {
  eyebrow: 'Новий гість',
  title: COMMON_TEXT.register,
  firstName: FIELD_TEXT.firstName,
  firstNameHint: 'напр. Олена',
  lastName: FIELD_TEXT.lastName,
  lastNameHint: 'напр. Коваль',
  email: FIELD_TEXT.email,
  password: FIELD_TEXT.password,
  confirmPassword: FIELD_TEXT.confirmPassword,
  submit: FIELD_TEXT.register,
  haveAccount: 'Уже маєте обліковий запис?',
  signIn: FIELD_TEXT.signIn,
  emailTaken: 'Цей e-mail уже зареєстровано. Увійдіть або відновіть пароль.',
  failure: 'Не вдалося зареєструватися. Спробуйте ще раз.',
} as const;
