import { Component, computed, input, output, signal } from '@angular/core';
import { FormField, form, validate } from '@angular/forms/signals';
import { StaffRole } from '@shared/api/generated/api-models';
import { ButtonVariant } from '@shared/models/button-variant.enum';
import type { SelectOption } from '@shared/models/select-option.model';
import { TextFieldType } from '@shared/models/text-field-type.enum';
import { Button } from '@shared/ui/button/button';
import { Dialog } from '@shared/ui/dialog/dialog';
import { MultiselectField } from '@shared/ui/multiselect-field/multiselect-field';
import { SelectField } from '@shared/ui/select-field/select-field';
import { TextField } from '@shared/ui/text-field/text-field';
import { submitValidForm } from '@shared/utils/submit-valid-form.util';
import { AccountErrorKind } from '@shared/validators/account-error-kind.enum';
import { buildAccountError } from '@shared/validators/build-account-error.util';
import { validateEmail } from '@shared/validators/email.validator';
import { validateFieldRefusals } from '@shared/validators/validate-field-refusals.validator';
import { ADMIN_STAFF_CONFIG } from '../../admin-staff.config';
import { HotelField } from '../../models/hotel-field.enum';
import { ADD_STAFF_TEXT } from '../../models/add-staff.constants';
import { STAFF_ROLE_OPTIONS } from '../../models/admin-staff.constants';
import { EMPTY_STAFF_INVITE_FORM, type StaffInviteFormModel } from '../../models/staff.model';
import type { StaffInviteRefusals } from '../../utils/describe-staff-invite-refusals.util';

/**
 * The add dialog (`ht-dialog`, UC-21): the e-mail, the role and, once the role is a receptionist, the
 * hotel chosen from the list (DEF-FORM-01). «Додати» is enabled only while every field is valid and
 * busy while the request runs (DEF-FLD-10); the e-mail is checked before anything is sent
 * (BKG-AUTH-002). It emits the values and leaves the request to the page; closing it (the cancel
 * button, ×, Escape, a click outside) emits `closed`. What the server refused shows at its field
 * until that field changes (FE-ERR-03).
 */
@Component({
  selector: 'ht-add-staff-dialog',
  imports: [Button, Dialog, FormField, MultiselectField, SelectField, TextField],
  templateUrl: './add-staff-dialog.html',
  host: { class: 'contents' },
})
export class AddStaffDialog {
  /** The hotels a receptionist may be assigned to. */
  readonly hotels = input<readonly SelectOption[]>([]);
  /** The hotels could not be read: the hotel field says so. */
  readonly hotelsFailed = input(false);
  /** The request runs: the action is busy and the dialog cannot be closed. */
  readonly busy = input(false);
  readonly refusals = input<StaffInviteRefusals>({});
  readonly submitted = output<StaffInviteFormModel>();
  readonly closed = output();

  protected readonly text = ADD_STAFF_TEXT;
  protected readonly roleOptions = STAFF_ROLE_OPTIONS;
  protected readonly emailType = TextFieldType.Email;
  protected readonly secondary = ButtonVariant.Secondary;

  private readonly several = ADMIN_STAFF_CONFIG.severalHotels;
  protected readonly model = signal<StaffInviteFormModel>({ ...EMPTY_STAFF_INVITE_FORM });
  protected readonly addForm = form(this.model, path => {
    validateEmail(path.email);
    validate(path.role, ({ value }) =>
      value() === '' ? buildAccountError(AccountErrorKind.StaffRoleRequired) : null
    );
    validate(path.hotelId, ({ value, valueOf }) =>
      valueOf(path.role) === StaffRole.Receptionist && !this.several && value() === ''
        ? buildAccountError(AccountErrorKind.StaffHotelRequired)
        : null
    );
    validate(path.hotelIds, ({ value, valueOf }) =>
      valueOf(path.role) === StaffRole.Receptionist && this.several && value().length === 0
        ? buildAccountError(AccountErrorKind.StaffHotelRequired)
        : null
    );
    validateFieldRefusals({ email: path.email, hotelIds: path.hotelId }, this.refusals);
  });
  /** The hotel is asked for once the role is a receptionist (one, or several by the product's variable); an admin has none. */
  protected readonly hotelField = computed(() => {
    if (this.model().role !== StaffRole.Receptionist) return HotelField.None;
    return this.several ? HotelField.Several : HotelField.One;
  });
  protected readonly hotelFields = HotelField;
  protected readonly hotelHint = computed(() =>
    this.hotelsFailed() ? ADD_STAFF_TEXT.hotelsFailed : undefined
  );

  protected send(): void {
    void submitValidForm(this.addForm, () => this.submitted.emit(this.model()));
  }

  /** The cancel button, ×, Escape and a click outside close the dialog; while the answer is on its way it offers none of them. */
  protected close(open: boolean): void {
    if (!open) this.closed.emit();
  }
}
