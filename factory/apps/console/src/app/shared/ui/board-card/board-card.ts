import { Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Button } from 'primeng/button';
import type { TaskPriority } from '@contracts';
import { AgentMark } from '@shared/ui/agent-mark/agent-mark';
import { PriorityPicker } from '@shared/ui/priority-picker/priority-picker';
import { TaskStateBadge } from '@shared/ui/task-state-badge/task-state-badge';
import { BOARD_CARD_TEXT } from '@shared/models/board-card.constants';
import type { BoardCardViewModel, CardDecisionKind } from '@shared/models/board-card.model';
import { MaybeLink } from '@shared/ui/maybe-link/maybe-link';

/**
 * One task on the board: its owner, the agent working on it now or why nobody
 * does, why its last attempt went back, its time and pull request, and a comment
 * form for the decisions its state allows.
 */
@Component({
  selector: 'fc-board-card',
  imports: [RouterLink, Button, AgentMark, MaybeLink, PriorityPicker, TaskStateBadge],
  templateUrl: './board-card.html',
})
export class BoardCard {
  readonly card = input.required<BoardCardViewModel>();
  /** The comment form of this card is open. */
  readonly commenting = input(false);
  readonly toggled = output<void>();
  readonly decided = output<{ readonly kind: CardDecisionKind; readonly comment: string }>();
  readonly prioritized = output<TaskPriority>();

  protected readonly text = BOARD_CARD_TEXT;

  protected decide(kind: CardDecisionKind, field: HTMLTextAreaElement): void {
    const comment = field.value.trim();
    if (!comment) {
      field.focus();
      return;
    }
    this.decided.emit({ kind, comment });
  }
}
