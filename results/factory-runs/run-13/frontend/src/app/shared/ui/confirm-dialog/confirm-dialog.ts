import { Component, computed, input, model, output } from '@angular/core';
import { ButtonVariant } from '@shared/models/button-variant.enum';
import { ConfirmDialogVariant } from '@shared/models/confirm-dialog-variant.enum';
import { Button } from '@shared/ui/button/button';
import { Dialog } from '@shared/ui/dialog/dialog';
import { CONFIRM_BUTTON_VARIANT, CONFIRM_DIALOG_TEXT } from './confirm-dialog.constants';

/**
 * The design system's confirmation (`ht-confirm-dialog`): asks before an action that changes or ends
 * something (DEF-UI-14) in an `ht-dialog` with two buttons — the action's own word (slot `confirm`;
 * the `danger` variant when it destroys) and «Скасувати», or «Назад» from the slot `cancel` when the
 * action is itself a cancellation. The heading is the slot `title`, the question the content. The
 * second button, ×, Escape and a click outside close it without acting (`open` becomes false); only
 * the first button emits `confirmed`, and the page, which runs the action, closes it.
 */
@Component({
  selector: 'ht-confirm-dialog',
  imports: [Button, Dialog],
  templateUrl: './confirm-dialog.html',
  host: { class: 'contents' },
})
export class ConfirmDialog {
  readonly open = model(false);
  readonly variant = input(ConfirmDialogVariant.Default);
  /** The action runs: its button is busy and disabled, so a second press sends nothing. */
  readonly busy = input(false);
  /** Shown where it is, not over the page: the gallery draws both variants at once. */
  readonly inFlow = input(false);
  /** The person pressed the action's button. */
  readonly confirmed = output();

  protected readonly text = CONFIRM_DIALOG_TEXT;
  protected readonly cancelVariant = ButtonVariant.Secondary;
  protected readonly confirmVariant = computed(() => CONFIRM_BUTTON_VARIANT[this.variant()]);

  protected cancel(): void {
    this.open.set(false);
  }

  protected confirm(): void {
    this.confirmed.emit();
  }
}
