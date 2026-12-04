import { HumanDecisionKind, ReturnRecipient } from '@contracts';
import { Component, computed, input, linkedSignal, output, signal } from '@angular/core';
import { Button } from 'primeng/button';
import type { TaskActions } from '@shared/utils/list-task-actions.util';
import { TASK_DETAILS_TEXT } from '../../models/task-details.constants';
import type { CommentDecision, CommentDecisionKind } from '../../models/task-details.model';

const NEEDS_COMMENT: ReadonlySet<CommentDecisionKind> = new Set([
  HumanDecisionKind.Correct,
  HumanDecisionKind.Comment,
  HumanDecisionKind.Reopen,
  HumanDecisionKind.Accept,
]);

/**
 * The decisions a person can take on a task with a comment: stop a running agent,
 * resume a blocked task, send work back, leave a note for the next attempt, reopen
 * finished work.
 */
@Component({
  selector: 'fc-task-decisions',
  imports: [Button],
  templateUrl: './task-decisions.html',
})
export class TaskDecisions {
  readonly actions = input.required<TaskActions>();
  readonly running = input(false);
  /** The approval card already offers "send back": it is not repeated here. */
  readonly approving = input(false);
  /** Who the task may be sent back to now (24.11); the developer when the API names nobody. */
  readonly recipients = input<readonly ReturnRecipient[]>([ReturnRecipient.Developer]);
  /** How many remarks on the code go with a send back. */
  readonly remarks = input(0);
  readonly decided = output<CommentDecision>();

  protected readonly text = TASK_DETAILS_TEXT;

  /** The comment being typed. */
  protected readonly draft = signal('');
  protected readonly Decision = HumanDecisionKind;
  /** The developer is offered here only where the approval card does not send back already. */
  protected readonly options = computed(() =>
    this.recipients()
      .filter(recipient => recipient !== ReturnRecipient.Developer || this.canCorrect())
      .map(recipient => ({ recipient, label: this.text.recipients[recipient] }))
  );
  protected readonly recipient = linkedSignal(
    () => this.options()[0]?.recipient ?? ReturnRecipient.Developer
  );
  protected readonly canSendBack = computed(() => this.options().length > 0);
  protected readonly visible = computed(() => {
    const allowed = this.actions();
    return (
      this.running() ||
      allowed.resume ||
      this.canSendBack() ||
      allowed.comment ||
      allowed.reopen ||
      allowed.accept
    );
  });

  private readonly canCorrect = computed(() => this.actions().correct && !this.approving());

  protected chooseRecipient(value: string): void {
    const chosen = this.options().find(option => option.recipient === value);
    if (chosen) this.recipient.set(chosen.recipient);
  }

  /** Sends the decision; one that needs a comment focuses the empty field instead. */
  protected decide(kind: CommentDecisionKind, field: HTMLTextAreaElement): void {
    const text = this.draft().trim();
    const hasRemarks = kind === HumanDecisionKind.Correct && this.remarks() > 0;
    if (NEEDS_COMMENT.has(kind) && !text && !hasRemarks) {
      field.focus();
      return;
    }
    const recipient = kind === HumanDecisionKind.Correct ? this.recipient() : null;
    const sentTo = recipient && recipient !== ReturnRecipient.Developer ? { recipient } : {};
    this.decided.emit({ kind, ...(text ? { comment: text } : {}), ...sentTo });
    this.draft.set('');
  }
}
