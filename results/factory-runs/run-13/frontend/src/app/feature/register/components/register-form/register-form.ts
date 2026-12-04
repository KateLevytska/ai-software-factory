import { Component, input, output, signal } from '@angular/core';
import { FormField, form } from '@angular/forms/signals';
import { submitValidForm } from '@shared/utils/submit-valid-form.util';
import { ButtonType } from '@shared/models/button-type.enum';
import { Button } from '@shared/ui/button/button';
import { NameFields } from '@shared/ui/name-fields/name-fields';
import { NewPassword } from '@shared/ui/new-password/new-password';
import { NoticeAlert } from '@shared/ui/notice-alert/notice-alert';
import { PasswordStrength } from '@shared/ui/password-strength/password-strength';
import { TextField } from '@shared/ui/text-field/text-field';
import { validateEmail } from '@shared/validators/email.validator';
import { PersonNameField } from '@shared/validators/person-name-field.enum';
import { validatePersonName } from '@shared/validators/person-name.validator';
import { validatePassword } from '@shared/validators/password.validator';
import { validatePasswordConfirmation } from '@shared/validators/password-confirmation.validator';
import { validateFieldRefusals } from '@shared/validators/validate-field-refusals.validator';
import { REGISTER_FORM_TEXT } from '../../models/register-form.constants';
import {
  EMPTY_REGISTER_FORM,
  type RegisterFailure,
  type RegisterFormModel,
  type RegisterRefusals,
} from '../../models/register-form.model';

/**
 * The registration form (`register.html`): an alert for a failed request, the names, the e-mail, the
 * password with its strength and requirements, its confirmation and «Зареєструватися» — the main
 * action, enabled only while every field is valid and busy while the request runs (DEF-FLD-10).
 * Every field is checked before anything is sent (BKG-AUTH-002, BKG-AUTH-003, DEF-ACC-06). It emits the
 * valid values and leaves the request to the page (FE-SPLIT-01).
 */
@Component({
  selector: 'ht-register-form',
  imports: [Button, FormField, NameFields, NewPassword, NoticeAlert, PasswordStrength, TextField],
  templateUrl: './register-form.html',
  host: { class: 'contents' },
})
export class RegisterForm {
  /** The request runs: the main action is busy and sends nothing twice. */
  readonly pending = input(false);
  /** What the alert over the form says of a failed request; none while there is no failure. */
  readonly failure = input<RegisterFailure | null>(null);
  /** The fields the server refused, each with the value sent and its error: shown at the field until it changes (FE-ERR-03). */
  readonly refusals = input<RegisterRefusals>({});
  readonly submitted = output<RegisterFormModel>();

  protected readonly text = REGISTER_FORM_TEXT;
  protected readonly submitType = ButtonType.Submit;
  protected readonly model = signal<RegisterFormModel>(EMPTY_REGISTER_FORM);
  protected readonly registerForm = form(this.model, path => {
    validatePersonName(path.firstName, PersonNameField.First);
    validatePersonName(path.lastName, PersonNameField.Last);
    validateEmail(path.email);
    validatePassword(path.password);
    validatePasswordConfirmation(path.confirmPassword, path.password);
    validateFieldRefusals(
      {
        firstName: path.firstName,
        lastName: path.lastName,
        email: path.email,
        password: path.password,
      },
      this.refusals
    );
  });

  /** `submit` marks every field touched, so an invalid form shows its errors; only valid values go out. */
  protected async onSubmit(): Promise<void> {
    await submitValidForm(this.registerForm, () => this.submitted.emit(this.model()));
  }
}
