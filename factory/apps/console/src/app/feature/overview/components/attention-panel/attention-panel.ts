import { HumanDecisionKind, TaskState } from '@contracts';
import { Component, computed, input, output, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Button } from 'primeng/button';
import type { ApprovalView, Task } from '@contracts';
import { buildTaskDetailsUrl } from '@core/routing/app-routes.constants';
import { buildBlockedAdvice } from '@shared/utils/build-blocked-advice.util';
import type {
  ApprovalDecision,
  BrandVariantPick,
  BrandVariantsAsk,
} from '@shared/models/approval.model';
import { ApprovalCard } from '@shared/ui/approval-card/approval-card';
import { TaskStateBadge } from '@shared/ui/task-state-badge/task-state-badge';
import { OVERVIEW_TEXT } from '../../models/overview.constants';

/** A human decision about one task, as the panel reports it to the page. */
export type TaskDecision =
  | ApprovalDecision
  | { readonly taskId: string; readonly kind: HumanDecisionKind.Resume; readonly comment?: string };

/**
 * Tasks that need a person (thesis 1.4.2): approval cards of the tasks that wait
 * (what is decided, facts, questions) and blocked tasks with what happened and
 * what the person can do.
 */
@Component({
  selector: 'fc-attention-panel',
  imports: [Button, RouterLink, TaskStateBadge, ApprovalCard],
  templateUrl: './attention-panel.html',
})
export class AttentionPanel {
  readonly tasks = input.required<readonly Task[]>();
  readonly approvals = input<readonly ApprovalView[]>([]);
  /** Turns a repository path into the address of its picture. */
  readonly fileUrl = input<(path: string) => string>(path => path);
  readonly decided = output<TaskDecision>();
  readonly variantsAsked = output<BrandVariantsAsk>();
  readonly variantChosen = output<BrandVariantPick>();

  protected readonly text = OVERVIEW_TEXT;
  protected readonly waiting = computed(() => {
    const views = new Map(this.approvals().map(approval => [approval.taskId, approval]));
    return this.tasks()
      .filter(task => task.state === TaskState.Waiting)
      .map(task => ({ task, view: views.get(task.id) ?? null, url: buildTaskDetailsUrl(task.id) }))
      .filter(
        (item): item is { task: Task; view: ApprovalView; url: string } => item.view !== null
      );
  });
  protected readonly blocked = computed(() =>
    this.tasks()
      .filter(task => task.state === TaskState.Blocked)
      .map(task => ({
        task,
        url: buildTaskDetailsUrl(task.id),
        ...buildBlockedAdvice(task.blockedReason),
      }))
  );
  protected readonly empty = computed(() => !this.waiting().length && !this.blocked().length);

  /** The comment typed for each blocked task, by task id. */
  protected readonly drafts = signal<Readonly<Record<string, string>>>({});

  protected write(taskId: string, text: string): void {
    this.drafts.update(all => ({ ...all, [taskId]: text }));
  }

  protected resume(taskId: string): void {
    const text = (this.drafts()[taskId] ?? '').trim();
    this.decided.emit({
      taskId,
      kind: HumanDecisionKind.Resume,
      ...(text ? { comment: text } : {}),
    });
    this.write(taskId, '');
  }
}
