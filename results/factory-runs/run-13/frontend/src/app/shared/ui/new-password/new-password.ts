import { Component, computed, input } from '@angular/core';
import { FormField, type FieldTree } from '@angular/forms/signals';
import { ACCOUNT_FIELD_TEXT } from '@shared/models/account-field.constants';
import { PasswordField } from '@shared/ui/password-field/password-field';
import { PasswordRequirements } from '@shared/ui/password-requirements/password-requirements';

/**
 * The password being set and its confirmation (`ht-new-password`, DEF-ACC-04): the password field, the
 * strength meter the screen puts in the slot `strength` (registration only, DEF-FLD-05), the live list
 * of requirements (DEF-FLD-04) and the confirmation field. The form gives the two fields of its model;
 * the confirmation's rule is `validatePasswordConfirmation`.
 */
@Component({
  selector: 'ht-new-password',
  imports: [FormField, PasswordField, PasswordRequirements],
  templateUrl: './new-password.html',
  host: { class: 'contents' },
})
export class NewPassword {
  readonly password = input.required<FieldTree<string>>();
  readonly confirmation = input.required<FieldTree<string>>();
  /** The first field's words: «Пароль» here, «Новий пароль» on the reset. */
  readonly label = input<string>(ACCOUNT_FIELD_TEXT.password);

  protected readonly text = ACCOUNT_FIELD_TEXT;
  protected readonly typed = computed(() => this.password()().value());
}
