import { Component, computed, input, model, output, signal } from '@angular/core';
import { FormField, form, maxLength, submit, validate } from '@angular/forms/signals';
import { Dialog } from 'primeng/dialog';
import { Textarea } from 'primeng/textarea';
import { DialogFooter } from '@shared/ui/dialog-footer/dialog-footer';
import { DeskAction } from '../../models/desk-action.enum';
import { RECEPTION_CONFIG } from '../../reception.config';
import { DESK_ACTION_TEXT, REJECT_TEXT } from '../../models/reception.constants';

/**
 * Reject with a reason (BKG-DESK-001, DEF-UI-14): the dialog is the confirmation, and the reason,
 * required and at most a long text, is what the guest reads in their notification.
 */
@Component({
  selector: 'ht-reject-dialog',
  imports: [FormField, Dialog, Textarea, DialogFooter],
  templateUrl: './reject-dialog.html',
})
export class RejectDialog {
  readonly visible = model(false);
  readonly busy = input(false);
  readonly message = input<string | null>(null);
  readonly rejected = output<string>();

  protected readonly text = REJECT_TEXT;
  protected readonly action = DESK_ACTION_TEXT[DeskAction.Reject];
  protected readonly mostLength = RECEPTION_CONFIG.reasonMaxLength;
  /** The page opens the dialog anew for each booking, so each starts with an empty reason. */
  protected readonly model = signal({ reason: '' });
  protected readonly rejectForm = form(this.model, fields => {
    validate(fields.reason, ({ value }) =>
      value().trim() ? undefined : { kind: 'required', message: REJECT_TEXT.required }
    );
    maxLength(fields.reason, RECEPTION_CONFIG.reasonMaxLength, {
      message: REJECT_TEXT.tooLong(RECEPTION_CONFIG.reasonMaxLength),
    });
  });
  protected readonly length = computed(() => this.model().reason.length);
  protected readonly error = computed(() => {
    const field = this.rejectForm.reason();
    return field.touched() ? (field.errors()[0]?.message ?? '') : '';
  });

  protected async send(): Promise<void> {
    await submit(this.rejectForm, async () => {
      this.rejected.emit(this.model().reason.trim());
      return undefined;
    });
  }
}
