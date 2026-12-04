import { Component, input, linkedSignal, output } from '@angular/core';
import { FormField, form, submit } from '@angular/forms/signals';
import { ButtonDirective } from 'primeng/button';
import { ProfileInput } from '@shared/api/generated/api-models';
import { LAST_NAME_MESSAGES, NAME_MESSAGES } from '@shared/models/form-messages.constants';
import { TextField } from '@shared/ui/text-field/text-field';
import { applyPhoneRules } from '@shared/validators/contact.validator';
import { applyNameRules } from '@shared/validators/credentials.validator';
import { PROFILE_TEXT } from '../../models/profile.constants';

/** The name and the phone in one save (DEF-ACC-12); Save only while every field is valid (DEF-FLD-10). */
@Component({
  selector: 'ht-personal-form',
  imports: [FormField, ButtonDirective, TextField],
  template: `
    <form class="flex flex-col gap-4" novalidate (submit)="$event.preventDefault(); save()">
      <div class="grid gap-4 md:grid-cols-2 md:items-start">
        <ht-text-field
          [formField]="personalForm.firstName"
          [label]="text.firstName"
          autocomplete="given-name"
        />
        <ht-text-field
          [formField]="personalForm.lastName"
          [label]="text.lastName"
          autocomplete="family-name"
        />
      </div>
      <ht-text-field
        [formField]="personalForm.phone"
        [label]="text.phone"
        [hint]="text.phoneHint"
        autocomplete="tel"
      />
      <button
        pButton
        type="submit"
        class="self-start"
        [loading]="busy()"
        [disabled]="busy() || personalForm().invalid()"
      >
        {{ text.save }}
      </button>
    </form>
  `,
})
export class PersonalForm {
  readonly initial = input.required<{ firstName: string; lastName: string; phone: string }>();
  readonly busy = input(false);
  readonly saved = output<ProfileInput>();

  protected readonly text = PROFILE_TEXT;
  protected readonly model = linkedSignal(() => ({ ...this.initial() }));
  protected readonly personalForm = form(this.model, fields => {
    applyNameRules(fields.firstName, NAME_MESSAGES);
    applyNameRules(fields.lastName, LAST_NAME_MESSAGES);
    applyPhoneRules(fields.phone, { optional: true });
  });

  protected async save(): Promise<void> {
    await submit(this.personalForm, async () => {
      const { firstName, lastName, phone } = this.model();
      this.saved.emit({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        phone: phone || null,
      });
      return undefined;
    });
  }
}
