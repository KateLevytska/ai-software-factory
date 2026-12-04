import { FIELD_TEXT } from '@shared/models/field-texts.constants';

/** User-facing text of the staff invitation page (FE-TEXT-01). */
export const INVITATION_TEXT = {
  eyebrow: 'Запрошення до команди',
  title: 'Створіть пароль',
  lead: 'Введіть e-mail, на який прийшло запрошення, код із листа, ваше ім’я та новий пароль.',
  email: FIELD_TEXT.email,
  code: FIELD_TEXT.code,
  firstName: FIELD_TEXT.firstName,
  lastName: FIELD_TEXT.lastName,
  password: FIELD_TEXT.password,
  confirmPassword: FIELD_TEXT.confirmPassword,
  submit: 'Почати',
  resend: FIELD_TEXT.resendCode,
  resent: 'Якщо запрошення дійсне, новий код уже в листі.',
  failure: FIELD_TEXT.codeFailure,
} as const;
