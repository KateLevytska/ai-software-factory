import { Component, computed, input, output } from '@angular/core';
import { DeskAction } from '@shared/api/generated/api-models';
import { ConfirmDialogVariant } from '@shared/models/confirm-dialog-variant.enum';
import { ConfirmDialog } from '@shared/ui/confirm-dialog/confirm-dialog';
import { CONFIRM_DIALOG_TEXT } from '@shared/ui/confirm-dialog/confirm-dialog.constants';
import { CONFIRMATION_WORDS } from '../../models/answer.constants';
import type { AnswerAction, DeskCardViewModel } from '../../models/desk.model';
import { RejectReasonForm } from '../reject-reason-form/reject-reason-form';

/**
 * The question before an answer to a booking (UC-16, UC-17, DEF-UI-14): confirming, asking for a call
 * and cancelling are a confirmation naming the booking (a cancellation in the danger look, its second button «Назад»); rejecting is the dialog with the reason. Nothing is sent
 * from here: the pressed action emits `answered` (with the reason of a rejection) and the page
 * sends it; the second button, ×, Escape and a click outside emit `closed`.
 */
@Component({
  selector: 'ht-answer-dialog',
  imports: [ConfirmDialog, RejectReasonForm],
  templateUrl: './answer-dialog.html',
  host: { class: 'contents' },
})
export class AnswerDialog {
  readonly action = input.required<AnswerAction>();
  readonly booking = input.required<DeskCardViewModel>();
  readonly busy = input(false);
  /** The reason of a rejection the server refused. */
  readonly refusedReason = input<string | null>(null);
  readonly answered = output<string | null>();
  readonly closed = output();

  /** The confirmation's words with its question about this booking; none for a rejection. */
  protected readonly confirmation = computed(() => {
    const action = this.action();
    if (action === DeskAction.Reject) return null;
    const words = CONFIRMATION_WORDS[action];
    const variant = words.destructive ? ConfirmDialogVariant.Danger : ConfirmDialogVariant.Default;
    const back = words.back ?? CONFIRM_DIALOG_TEXT.cancel;
    return { ...words, question: words.question(this.booking()), variant, back };
  });

  /** The confirmation closed itself: the second button, ×, Escape or a click outside. */
  protected close(open: boolean): void {
    if (!open && !this.busy()) this.closed.emit();
  }
}
