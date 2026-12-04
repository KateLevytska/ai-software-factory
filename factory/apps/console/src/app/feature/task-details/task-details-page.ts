import { Component, DestroyRef, computed, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { CodeComment, TaskPriority } from '@contracts';
import { FactoryApiService } from '@core/api/factory-api-service/factory-api-service';
import { ClockService } from '@core/clock/clock-service/clock-service';
import { AppRoute } from '@core/routing/app-route.enum';
import { FactoryStateService } from '@core/state/factory-state-service/factory-state-service';
import { buildBlockedAdvice } from '@shared/utils/build-blocked-advice.util';
import { formatDuration } from '@shared/utils/format-duration.util';
import { formatRepoPaths } from '@shared/utils/format-repo-paths.util';
import { listTaskActions } from '@shared/utils/list-task-actions.util';
import { describeTaskStanding } from '@shared/utils/describe-task-standing.util';
import type {
  ApprovalDecision,
  BrandVariantPick,
  BrandVariantsAsk,
} from '@shared/models/approval.model';
import { ApprovalCard } from '@shared/ui/approval-card/approval-card';
import { TaskRuns } from './components/task-runs/task-runs';
import { TaskDecisions } from './components/task-decisions/task-decisions';
import { TaskReport } from './components/task-report/task-report';
import { BugReports } from './components/bug-reports/bug-reports';
import { TaskDiffView } from './components/task-diff/task-diff';
import { DocLink } from '@shared/ui/doc-link/doc-link';
import { TaskTab } from './models/task-tab.enum';
import { TaskSummary } from './components/task-summary/task-summary';
import { TASK_DETAILS_TEXT } from './models/task-details.constants';
import type {
  CommentDecision,
  TaskLinkViewModel,
  TaskTimeViewModel,
} from './models/task-details.model';
import {
  PullRequestState,
  HumanDecisionKind,
  ReportStatus,
  ReturnRecipient,
  RunStatus,
  TaskState,
  RunPurpose,
} from '@contracts';

/**
 * One task: what it is for, where it stands and why, its approval card while it
 * waits, its runs with their context and steps, and the decisions a person can take
 * (thesis 3.6).
 */
@Component({
  selector: 'fc-task-details-page',
  imports: [
    RouterLink,
    TaskRuns,
    ApprovalCard,
    TaskSummary,
    TaskDecisions,
    TaskReport,
    BugReports,
    TaskDiffView,
    DocLink,
  ],
  // The page is the flex column itself: its states are top-level guards (FE-CQ-03).
  host: { class: 'flex flex-col gap-6' },
  templateUrl: './task-details-page.html',
})
export class TaskDetailsPage {
  private readonly api = inject(FactoryApiService);
  private readonly state = inject(FactoryStateService);
  private readonly clock = inject(ClockService);

  /** Bound from the :taskId route parameter (FE-ROUTE-03). */
  readonly taskId = input.required<string>();

  protected readonly text = TASK_DETAILS_TEXT;
  protected readonly home = ['/', AppRoute.Home];
  protected readonly now = this.clock.now;
  protected readonly fileUrl = (path: string): string => this.api.buildWorkspaceFileUrl(path);
  protected readonly details = this.api.createTaskResource(this.taskId, this.state.version);
  protected readonly actions = computed(() => {
    const task = this.details.value()?.task;
    return listTaskActions(
      task?.state ?? TaskState.Created,
      task?.pr?.state === PullRequestState.Merged
    );
  });
  protected readonly runs = computed(() =>
    (this.details.value()?.runs ?? []).map(run => ({
      run,
      label: `${run.id} · ${this.text.purposes[run.purpose ?? RunPurpose.Task]} · ${run.status}`,
    }))
  );
  protected readonly task = computed(() => this.details.value()?.task ?? null);
  /** The approval card while the task waits for a person; null otherwise. */
  protected readonly approval = computed(() => {
    const loaded = this.details.value();
    return loaded?.approval ? { task: loaded.task, view: loaded.approval } : null;
  });
  protected readonly events = computed(() => this.details.value()?.events ?? []);
  /** The review and QA report; empty while there is none. */
  protected readonly report = computed(() => this.details.value()?.report ?? []);
  protected readonly bugs = computed(() => this.details.value()?.bugs ?? []);
  protected readonly recipients = computed(
    () => this.details.value()?.recipients ?? [ReturnRecipient.Developer]
  );
  protected readonly TaskTab = TaskTab;
  protected readonly selectedTab = signal(TaskTab.Overview);
  /** The task's code, read once the Code tab is open (24.11). */
  protected readonly diff = this.api.createTaskDiffResource(
    this.taskId,
    this.state.version,
    computed(() => this.selectedTab() === TaskTab.Code)
  );
  /** The person's remarks on lines of the code: sent with the one report, then cleared. */
  protected readonly remarks = signal<readonly CodeComment[]>([]);
  /** The tabs, each with how many open things it holds. */
  protected readonly tabs = computed(() => {
    const openBugs = this.bugs().filter(bug => bug.status === ReportStatus.Open).length;
    const counts: Record<TaskTab, number> = {
      [TaskTab.Overview]: 0,
      [TaskTab.Bugs]: openBugs,
      [TaskTab.Code]: this.remarks().length,
    };
    return Object.values(TaskTab).map(id => ({
      id,
      label: counts[id] ? `${this.text.tabs[id]} (${counts[id]})` : this.text.tabs[id],
      selected: id === this.selectedTab(),
    }));
  });
  protected readonly isRunning = computed(() =>
    this.runs().some(run => run.run.status === RunStatus.Running)
  );

  /** Who works on the task now, or why nobody does, and its counters. */
  protected readonly standing = computed(() => {
    const task = this.details.value()?.task;
    const snapshot = this.state.snapshot();
    return task && snapshot ? describeTaskStanding(task, snapshot) : null;
  });
  protected readonly time = computed<TaskTimeViewModel | null>(() => {
    const timing = this.state.snapshot()?.timing?.[this.taskId()];
    return timing
      ? {
          elapsed: formatDuration(timing.workMs),
          agents: formatDuration(timing.agentMs),
          checks: formatDuration(timing.checksMs),
          human: formatDuration(timing.humanMs),
        }
      : null;
  });
  protected readonly blocked = computed(() => {
    const task = this.details.value()?.task;
    return task?.state === TaskState.Blocked ? buildBlockedAdvice(task.blockedReason) : null;
  });
  protected readonly lastReason = computed(() => {
    const task = this.details.value()?.task;
    const settled: readonly string[] = [TaskState.Done, TaskState.Blocked];
    return task && !settled.includes(task.state) && task.lastReason
      ? formatRepoPaths(task.lastReason)
      : null;
  });
  protected readonly pullRequest = computed<TaskLinkViewModel | null>(() => {
    const pr = this.details.value()?.task.pr;
    if (!pr) return null;
    return {
      label: pr.number
        ? `${this.text.pullRequest} #${pr.number} · ${pr.state}`
        : `${this.text.branch} ${pr.branch} · ${pr.state}`,
      url: pr.url ?? null,
    };
  });

  constructor() {
    inject(DestroyRef).onDestroy(this.clock.watch());
  }

  /** The brand card: the person asks the designer for three variants of one item. */
  protected askVariants(ask: BrandVariantsAsk): void {
    void this.state.requestBrandVariants(ask.taskId, ask.request);
  }

  /** The brand card: the person takes a variant in place of its item. */
  protected chooseVariant(pick: BrandVariantPick): void {
    void this.state.chooseBrandVariant(pick.taskId, pick.choice);
  }

  protected decide(decision: CommentDecision | ApprovalDecision): void {
    if (!('taskId' in decision)) {
      void this.state.decide(this.taskId(), this.withRemarks(decision));
      return;
    }
    const { taskId, uploads, ...request } = decision;
    void this.state.decide(taskId, request, uploads ?? {});
  }

  protected addRemark(remark: CodeComment): void {
    this.remarks.update(all => [...all, remark]);
  }

  protected removeRemark(index: number): void {
    this.remarks.update(all => all.filter((_, at) => at !== index));
  }

  /** A send back carries her remarks on the code in the same report; they are sent once. */
  private withRemarks(
    decision: CommentDecision
  ): CommentDecision & { codeComments?: CodeComment[] } {
    const remarks = this.remarks();
    if (decision.kind !== HumanDecisionKind.Correct || !remarks.length) return decision;
    this.remarks.set([]);
    return { ...decision, codeComments: [...remarks] };
  }

  /** The person leaves a review or QA finding out: it is neither sent back nor reported again. */
  protected skip(findingId: string): void {
    void this.state.decide(this.taskId(), { kind: HumanDecisionKind.Skip, findings: [findingId] });
  }

  protected prioritize(priority: TaskPriority): void {
    void this.state.setPriority(this.taskId(), priority);
  }
}
