import { Component, input, output, signal } from '@angular/core';
import { FormField, form, submit } from '@angular/forms/signals';
import { ButtonDirective } from 'primeng/button';
import { AlertMessage } from '@shared/ui/alert-message/alert-message';
import { TextField } from '@shared/ui/text-field/text-field';
import { applyPhoneRules } from '@shared/validators/contact.validator';
import { HOTEL_DETAILS_TEXT } from '../../models/hotel-details.constants';

/** Book of a room: the phone when the account has none (the owner's decision), then the booking. */
@Component({
  selector: 'ht-room-booking-form',
  imports: [FormField, ButtonDirective, AlertMessage, TextField],
  template: `
    <form class="flex flex-col gap-3" novalidate (submit)="$event.preventDefault(); book()">
      @if (needsPhone()) {
        <ht-text-field
          [formField]="phoneForm.phone"
          [label]="text.phone"
          [hint]="text.phoneHint"
          autocomplete="tel"
        />
      }
      <ht-alert-message [text]="message()" />
      <button
        pButton
        type="submit"
        [loading]="busy()"
        [disabled]="busy() || (needsPhone() && phoneForm().invalid())"
      >
        {{ text.book }}
      </button>
    </form>
  `,
})
export class RoomBookingForm {
  readonly needsPhone = input(false);
  readonly busy = input(false);
  readonly message = input<string | null>(null);
  readonly booked = output<string | undefined>();

  protected readonly text = HOTEL_DETAILS_TEXT;
  protected readonly model = signal({ phone: '' });
  protected readonly phoneForm = form(this.model, fields =>
    applyPhoneRules(fields.phone, { optional: false })
  );

  protected async book(): Promise<void> {
    if (!this.needsPhone()) {
      this.booked.emit(undefined);
      return;
    }
    await submit(this.phoneForm, async () => {
      this.booked.emit(this.model().phone);
      return undefined;
    });
  }
}
