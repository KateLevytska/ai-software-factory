import { Component, input, linkedSignal, output } from '@angular/core';
import { FormField, form } from '@angular/forms/signals';
import { ButtonType } from '@shared/models/button-type.enum';
import { TextFieldType } from '@shared/models/text-field-type.enum';
import { AccountRow } from '@shared/ui/account-row/account-row';
import { Button } from '@shared/ui/button/button';
import { NameFields } from '@shared/ui/name-fields/name-fields';
import { TextField } from '@shared/ui/text-field/text-field';
import { ButtonVariant } from '@shared/models/button-variant.enum';
import { submitValidForm } from '@shared/utils/submit-valid-form.util';
import { PersonNameField } from '@shared/validators/person-name-field.enum';
import { validatePersonName } from '@shared/validators/person-name.validator';
import { validatePhone } from '@shared/validators/phone.validator';
import { validateServerRefusal } from '@shared/validators/validate-server-refusal.validator';
import { PROFILE_FORM_TEXT } from '../../models/profile-form.constants';
import {
  EMPTY_PROFILE_FORM,
  type ProfileFormModel,
  type ProfileRefusals,
} from '../../models/profile-form.model';

/**
 * The personal data of the profile (`profile.html`): first and last name, phone, the password row
 * and «Зберегти» — the main action, enabled only while every field is valid and busy while the
 * request runs (DEF-FLD-10). Every field is checked before anything is sent (DEF-ACC-06, DEF-ACC-10).
 * It opens with the current values (DEF-FORM-03), emits the valid ones and leaves the request to the
 * page (FE-SPLIT-01); «Змінити» of the password asks the page to open its dialog.
 */
@Component({
  selector: 'ht-profile-form',
  imports: [AccountRow, Button, FormField, NameFields, TextField],
  templateUrl: './profile-form.html',
  host: { class: 'contents' },
})
export class ProfileForm {
  /** The values the form opens with: the person's current ones. */
  readonly initialValue = input<ProfileFormModel>(EMPTY_PROFILE_FORM);
  /** The request runs: the main action is busy and sends nothing twice. */
  readonly pending = input(false);
  /** The fields the server refused, each with the value sent: shown at the field until it changes (FE-ERR-03). */
  readonly refusals = input<ProfileRefusals>({});
  readonly submitted = output<ProfileFormModel>();
  readonly passwordChangeRequested = output<void>();

  protected readonly text = PROFILE_FORM_TEXT;
  protected readonly submitType = ButtonType.Submit;
  protected readonly secondary = ButtonVariant.Secondary;
  protected readonly telType = TextFieldType.Tel;
  protected readonly model = linkedSignal(() => this.initialValue());
  protected readonly profileForm = form(this.model, path => {
    validateServerRefusal(path.firstName, () => this.refusals().firstName ?? null);
    validateServerRefusal(path.lastName, () => this.refusals().lastName ?? null);
    validateServerRefusal(path.phone, () => this.refusals().phone ?? null);
    validatePersonName(path.firstName, PersonNameField.First);
    validatePersonName(path.lastName, PersonNameField.Last);
    validatePhone(path.phone, false);
  });

  /** `submit` marks every field touched, so an invalid form shows its errors; only valid values go out. */
  protected async onSubmit(): Promise<void> {
    await submitValidForm(this.profileForm, () => this.submitted.emit(this.model()));
  }
}
