import { PathKind, SchemaPath, pattern, required } from '@angular/forms/signals';
import { FORM_RULES } from '@shared/config/form-rules.config';
import { CODE_MESSAGES, PHONE_MESSAGES } from '@shared/models/form-messages.constants';

type TextPath<TPathKind extends PathKind> = SchemaPath<string, 1, TPathKind>;

/** DEF-ACC-10 in a form's schema: a phone of the product's country; `optional` lets it stay empty. */
export function applyPhoneRules<TPathKind extends PathKind = PathKind.Root>(
  path: TextPath<TPathKind>,
  options: { optional: boolean }
): void {
  if (!options.optional) required(path, { message: PHONE_MESSAGES.required });
  pattern(path, FORM_RULES.phonePattern, { message: PHONE_MESSAGES.invalid });
}

/** DEF-ACC-07 in a form's schema: the code of the product's digits. */
export function applyCodeRules<TPathKind extends PathKind = PathKind.Root>(
  path: TextPath<TPathKind>
): void {
  required(path, { message: CODE_MESSAGES.required });
  pattern(path, FORM_RULES.codePattern, { message: CODE_MESSAGES.invalid });
}
