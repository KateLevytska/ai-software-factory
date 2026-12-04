import { Component, computed, input, model, output, signal } from '@angular/core';
import { FormField, applyWhenValue, form, required, submit } from '@angular/forms/signals';
import { Dialog } from 'primeng/dialog';
import { Select } from 'primeng/select';
import { UserRole } from '@core/auth/user-role.enum';
import { FieldLabels } from '@core/theme/field-labels.enum';
import { StaffInput } from '@shared/api/generated/api-models';
import { EMAIL_MESSAGES } from '@shared/models/form-messages.constants';
import { ChoiceOption } from '@shared/models/stay-change.model';
import { TextFieldType } from '@shared/models/text-field-type.enum';
import { DialogFooter } from '@shared/ui/dialog-footer/dialog-footer';
import { FieldFrame } from '@shared/ui/field-frame/field-frame';
import { TextField } from '@shared/ui/text-field/text-field';
import { applyEmailRules } from '@shared/validators/credentials.validator';
import { ADD_STAFF_TEXT, STAFF_ROLE_CHOICES } from '../../models/admin-staff.constants';

interface AddStaffModel {
  email: string;
  role: UserRole;
  hotelId: string;
}

const isReceptionist = (value: AddStaffModel): boolean => value.role === UserRole.Receptionist;

/**
 * A new staff member (BKG-STAFF-001, pattern staff-admin): the e-mail, the role and, for a
 * receptionist, the hotel they serve; the invitation's code goes to the e-mail.
 */
@Component({
  selector: 'ht-add-staff-dialog',
  imports: [FormField, Dialog, Select, DialogFooter, FieldFrame, TextField],
  templateUrl: './add-staff-dialog.html',
})
export class AddStaffDialog {
  readonly visible = model(false);
  readonly hotels = input<readonly ChoiceOption[]>([]);
  readonly busy = input(false);
  readonly message = input<string | null>(null);
  readonly invited = output<StaffInput>();

  protected readonly text = ADD_STAFF_TEXT;
  protected readonly labels = FieldLabels.Visible;
  protected readonly emailType = TextFieldType.Email;
  protected readonly roleChoices = STAFF_ROLE_CHOICES;
  protected readonly hotelChoices = computed(() => [...this.hotels()]);
  protected readonly model = signal<AddStaffModel>({
    email: '',
    role: UserRole.Receptionist,
    hotelId: '',
  });
  protected readonly staffForm = form(this.model, fields => {
    applyEmailRules(fields.email, EMAIL_MESSAGES);
    applyWhenValue(fields, isReceptionist, receptionist => {
      required(receptionist.hotelId, { message: ADD_STAFF_TEXT.chooseHotel });
    });
  });
  protected readonly needsHotel = computed(() => isReceptionist(this.model()));

  protected async save(): Promise<void> {
    await submit(this.staffForm, async () => {
      const value = this.model();
      this.invited.emit({
        email: value.email.trim(),
        role: value.role,
        hotelId: isReceptionist(value) ? value.hotelId : null,
      });
      return undefined;
    });
  }
}
