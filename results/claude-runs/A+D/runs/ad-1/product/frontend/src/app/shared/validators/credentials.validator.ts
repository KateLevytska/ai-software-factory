import {
  PathKind,
  SchemaPath,
  maxLength,
  pattern,
  required,
  validate,
} from '@angular/forms/signals';
import { CREDENTIALS_CONFIG } from '@shared/config/credentials.config';
import { CredentialErrorKind } from '@shared/models/credential-error-kind.enum';

/** The texts a form shows for an empty and for an invalid credential field. */
export interface CredentialMessages {
  readonly required: string;
  readonly invalid: string;
}

type TextPath<TPathKind extends PathKind> = SchemaPath<string, 1, TPathKind>;

/** A required field whose value must match the format of a domain rule. */
function applyFormatRules<TPathKind extends PathKind>(
  path: TextPath<TPathKind>,
  format: RegExp,
  messages: CredentialMessages
): void {
  required(path, { message: messages.required });
  pattern(path, format, { message: messages.invalid });
}

/**
 * BKG-AUTH-002 in a form's schema: required, the domain's format, at most
 * `accounts.email.maxLength` characters.
 */
export function applyEmailRules<TPathKind extends PathKind = PathKind.Root>(
  path: TextPath<TPathKind>,
  messages: CredentialMessages
): void {
  applyFormatRules(path, CREDENTIALS_CONFIG.emailPattern, messages);
  maxLength(path, CREDENTIALS_CONFIG.emailMaxLength, { message: messages.invalid });
}

/** BKG-AUTH-003 in a form's schema: required and the domain's strength, on every password field. */
export function applyPasswordRules<TPathKind extends PathKind = PathKind.Root>(
  path: TextPath<TPathKind>,
  messages: CredentialMessages
): void {
  applyFormatRules(path, CREDENTIALS_CONFIG.passwordPattern, messages);
}

/**
 * DEF-ACC-06 in a form's schema: a first or last name of `accounts.personName.minLength`–
 * `accounts.personName.maxLength` Latin or Cyrillic letters.
 */
export function applyNameRules<TPathKind extends PathKind = PathKind.Root>(
  path: TextPath<TPathKind>,
  messages: CredentialMessages
): void {
  applyFormatRules(path, CREDENTIALS_CONFIG.namePattern, messages);
}

/** DEF-ACC-04 in a form's schema: the confirm field is required and must equal the new password. */
export function applyPasswordMatchRules<TPathKind extends PathKind = PathKind.Root>(
  confirmPath: TextPath<TPathKind>,
  passwordPath: TextPath<TPathKind>,
  messages: CredentialMessages
): void {
  required(confirmPath, { message: messages.required });
  validate(confirmPath, ({ value, valueOf }) =>
    value() === valueOf(passwordPath)
      ? undefined
      : { kind: CredentialErrorKind.PasswordMismatch, message: messages.invalid }
  );
}
