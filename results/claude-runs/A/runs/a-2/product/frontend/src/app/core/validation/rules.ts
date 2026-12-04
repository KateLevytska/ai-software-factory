import { maxLength, minLength, pattern, required, validate, type SchemaPath } from '@angular/forms/signals';
import { EMAIL_MAX_LENGTH, EMAIL_PATTERN } from './email';

/** Reusable rules of the Signal Forms schemas: every form uses the same messages for the same fields. */

export const EMAIL_FORMAT_MESSAGE = 'Введіть e-mail у форматі name@example.com';

/** The agreed e-mail format: an invalid e-mail shows a field error and sends no request. */
export function emailRules(path: SchemaPath<string>, options: { required?: boolean } = {}): void {
  if (options.required ?? true) required(path, { message: 'Введіть e-mail' });
  pattern(path, EMAIL_PATTERN, { message: EMAIL_FORMAT_MESSAGE });
  maxLength(path, EMAIL_MAX_LENGTH, { message: `E-mail має містити не більше ${EMAIL_MAX_LENGTH} символів` });
}

export interface PasswordLimits {
  minLength: number;
  maxLength: number;
}

/** The password rules of the backend: the length within the limits, at least one letter and one digit. */
export function newPasswordRules(path: SchemaPath<string>, limits: PasswordLimits): void {
  required(path, { message: 'Введіть пароль' });
  minLength(path, limits.minLength, { message: `Пароль має містити щонайменше ${limits.minLength} символів` });
  maxLength(path, limits.maxLength, { message: `Пароль має містити не більше ${limits.maxLength} символів` });
  validate(path, ({ value }) =>
    value() && !(/\p{L}/u.test(value()) && /\p{N}/u.test(value()))
      ? { kind: 'passwordStrength', message: 'Пароль має містити щонайменше одну літеру та одну цифру' }
      : undefined,
  );
}

export function passwordConfirmationRules(path: SchemaPath<string>, passwordPath: SchemaPath<string>): void {
  required(path, { message: 'Повторіть пароль' });
  validate(path, ({ value, valueOf }) =>
    value() && value() !== valueOf(passwordPath)
      ? { kind: 'mismatch', message: 'Паролі не збігаються. Введіть той самий пароль ще раз' }
      : undefined,
  );
}

export function nameRules(path: SchemaPath<string>, what: 'імʼя' | 'прізвище', max: number): void {
  required(path, { message: `Введіть ${what}` });
  maxLength(path, max, { message: `Поле має містити не більше ${max} символів` });
}

export const PHONE_MESSAGE = 'Введіть телефон у форматі +380 50 123 45 67';

export function phoneRules(path: SchemaPath<string>, phonePattern: string, options: { required?: boolean } = {}): void {
  if (options.required) required(path, { message: 'Вкажіть телефон, щоб готель міг з вами зв’язатися' });
  pattern(path, new RegExp(phonePattern), { message: PHONE_MESSAGE });
}

export function codeRules(path: SchemaPath<string>, digits: number): void {
  required(path, { message: 'Введіть код з листа' });
  pattern(path, new RegExp(`^\\d{${digits}}$`), { message: `Код складається з ${digits} цифр. Перевірте лист` });
}
