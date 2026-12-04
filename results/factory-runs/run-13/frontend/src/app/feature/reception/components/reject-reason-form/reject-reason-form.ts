import { Component, computed, input, output, signal } from '@angular/core';
import { FormField, disabled, form, maxLength, validate } from '@angular/forms/signals';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { ButtonVariant } from '@shared/models/button-variant.enum';
import { submitValidForm } from '@shared/utils/submit-valid-form.util';
import { validateServerRefusal } from '@shared/validators/validate-server-refusal.validator';
import { Button } from '@shared/ui/button/button';
import { Dialog } from '@shared/ui/dialog/dialog';
import { TextArea } from '@shared/ui/text-area/text-area';
import type { DeskCardViewModel } from '../../models/desk.model';
import {
  EMPTY_REJECT_REASON_FORM,
  RejectReasonFormModel,
} from '../../models/reject-reason-form.model';
import { REJECT_REASON_FORM_TEXT } from '../../models/reject-reason-form.constants';

const BLANK_REASON = 'blank-reason';
const REFUSED_REASON = 'refused-reason';

/**
 * The rejection's question (`ht-dialog` with a text area, UC-16): the booking asked about and the
 * reason the customer will see, at most `fields.longTextMaxLength` characters with a counter. The
 * action stays off while the reason is blank or too long. It emits the reason typed and leaves the
 * request to the page; closing it (the cancel button, ×, Escape, a click outside) emits `closed`.
 * `refusedReason` is the reason the server refused: its error shows at the field until it is changed.
 */
@Component({
  selector: 'ht-reject-reason-form',
  imports: [Button, Dialog, FormField, TextArea],
  templateUrl: './reject-reason-form.html',
  host: { class: 'contents' },
})
export class RejectReasonForm {
  readonly booking = input.required<DeskCardViewModel>();
  /** The request runs: the action is busy and the question cannot be closed. */
  readonly busy = input(false);
  readonly refusedReason = input<string | null>(null);
  readonly submitted = output<string>();
  readonly closed = output();

  protected readonly text = REJECT_REASON_FORM_TEXT;
  protected readonly secondary = ButtonVariant.Secondary;
  protected readonly danger = ButtonVariant.Danger;
  protected readonly stay = computed(() => this.booking().dates);

  protected readonly model = signal<RejectReasonFormModel>({ ...EMPTY_REJECT_REASON_FORM });
  protected readonly rejectForm = form(this.model, path => {
    validate(path.reason, ({ value }) =>
      value().trim() === ''
        ? { kind: BLANK_REASON, message: REJECT_REASON_FORM_TEXT.reasonRequired }
        : null
    );
    maxLength(path.reason, PRODUCT_CONFIG.fields.longTextMaxLength, {
      message: REJECT_REASON_FORM_TEXT.reasonTooLong,
    });
    disabled(path.reason, () => this.busy());
    validateServerRefusal(path.reason, () => {
      const sentValue = this.refusedReason();
      return sentValue === null
        ? null
        : {
            sentValue,
            error: { kind: REFUSED_REASON, message: REJECT_REASON_FORM_TEXT.reasonRequired },
          };
    });
  });

  protected send(): void {
    void submitValidForm(this.rejectForm, () => this.submitted.emit(this.model().reason));
  }

  /** The cancel button, ×, Escape and a click outside close the question; while the answer is on its way the dialog does not offer them. */
  protected close(open: boolean): void {
    if (!open) this.closed.emit();
  }
}
