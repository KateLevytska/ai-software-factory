import { Component, DestroyRef, computed, effect, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import {
  FactoryMode,
  TASK_STATES,
  type AgentRole,
  type NewTaskRequest,
  type TaskState,
  EventType,
} from '@contracts';
import { FactoryApiService } from '@core/api/factory-api-service/factory-api-service';
import { ClockService } from '@core/clock/clock-service/clock-service';
import { FactoryStateService } from '@core/state/factory-state-service/factory-state-service';
import { buildAgentActivity } from '@shared/utils/build-agent-activity.util';
import { AGENT_ROLE_PRESENTATION } from '@shared/models/agent-role.constants';
import { findEventAgent } from '@shared/utils/find-event-agent.util';
import { ActivityFeed } from '@shared/ui/activity-feed/activity-feed';
import { AgentBoard } from './components/agent-board/agent-board';
import { AttentionPanel, TaskDecision } from './components/attention-panel/attention-panel';
import { KpiTiles } from './components/kpi-tiles/kpi-tiles';
import { NewTaskPanel } from './components/new-task-panel/new-task-panel';
import { ProjectHeader } from './components/project-header/project-header';
import type { CardDecision, CardPriority } from '@shared/models/board-card.model';
import type { NewTaskDependencyOption, NewTaskRoleOption } from '@shared/models/new-task.model';
import {
  IMPORTANT_EVENTS,
  OVERVIEW_TEXT,
  PROBLEM_STATUS,
  QUERY_PARAM,
  STATES_PARAM,
} from './models/overview.constants';

/**
 * Factory overview: metrics, the agent board, decisions waiting for a human and live
 * activity (thesis 3.6). Choosing an agent on the board narrows the activity to it.
 */
import type { BrandVariantPick, BrandVariantsAsk } from '@shared/models/approval.model';
@Component({
  selector: 'fc-overview-page',
  imports: [KpiTiles, AgentBoard, AttentionPanel, ActivityFeed, NewTaskPanel, ProjectHeader],
  templateUrl: './overview-page.html',
})
export class OverviewPage {
  private readonly state = inject(FactoryStateService);
  private readonly api = inject(FactoryApiService);
  private readonly clock = inject(ClockService);

  protected readonly text = OVERVIEW_TEXT;
  /** The new-task form is open; the kinds of work per agent are read when it opens. */
  protected readonly adding = signal(false);
  private readonly kinds = signal<Partial<Record<AgentRole, string[]>>>({});
  /** Every agent that takes tasks, with its kinds of work (run-3, case 1). */
  protected readonly taskRoles = computed<NewTaskRoleOption[]>(() =>
    (Object.entries(this.kinds()) as [AgentRole, string[]][]).map(([role, kinds]) => ({
      role,
      label: AGENT_ROLE_PRESENTATION[role].label,
      kinds,
    }))
  );
  protected readonly dependencyOptions = computed<NewTaskDependencyOption[]>(() =>
    (this.snapshot()?.tasks ?? []).map(task => ({
      id: task.id,
      label: `${task.id} · ${task.title}`,
    }))
  );
  protected readonly snapshot = this.state.snapshot;
  protected readonly approvals = this.state.approvals;
  protected readonly error = this.state.error;
  protected readonly connection = this.state.connection;
  /** Ticks every second while the page is open: timers of running work. */
  protected readonly now = this.clock.now;
  /** Live events: the board's cards show the tests a QA agent runs now. */
  protected readonly events = this.state.events;
  protected readonly fileUrl = (path: string): string => this.api.buildWorkspaceFileUrl(path);
  /** The agent whose board and activity are shown; null shows all of them. */
  protected readonly agent = signal<AgentRole | null>(null);
  /** Task states the board shows, kept in the address (?states=BLOCKED,WAITING) so a link opens the same view. */
  private readonly params = inject(ActivatedRoute).snapshot.queryParamMap;
  protected readonly states = signal<readonly TaskState[]>(
    (this.params.get(STATES_PARAM) ?? '')
      .split(',')
      .filter((part): part is TaskState => (TASK_STATES as readonly string[]).includes(part))
  );
  /** Words the board cards must contain, kept in the address as ?q= (case 38). */
  protected readonly query = signal(this.params.get(QUERY_PARAM) ?? '');
  /** The feed shows states, failures and decisions; "Everything" adds every tool call and check. */
  protected readonly keyEventsOnly = signal(true);
  /** Agents of this project: the roles the factory can run (the rest are hidden). */
  protected readonly activity = computed(() => {
    const snap = this.snapshot();
    if (!snap) return [];
    const enabled = snap.project.limits ? new Set(Object.keys(snap.project.limits)) : null;
    return buildAgentActivity(snap.tasks, snap.runs, this.state.events()).filter(
      activity => !enabled || enabled.has(activity.role) || activity.runs > 0
    );
  });
  protected readonly feed = computed(() => {
    const agent = this.agent();
    const everything = !this.keyEventsOnly();
    const roleOfRun = new Map((this.snapshot()?.runs ?? []).map(run => [run.id, run.role]));
    return this.state
      .events()
      .filter(event => event.type !== EventType.RunUsage && event.type !== EventType.RunSkillLoaded)
      .filter(
        event =>
          everything || IMPORTANT_EVENTS.has(event.type) || PROBLEM_STATUS.has(event.status ?? '')
      )
      .filter(event => agent === null || findEventAgent(event, roleOfRun) === agent);
  });

  constructor() {
    inject(DestroyRef).onDestroy(this.clock.watch());
    const router = inject(Router);
    effect(() => {
      const states = this.states();
      const query = this.query().trim();
      void router.navigate([], {
        queryParams: {
          [STATES_PARAM]: states.length ? states.join(',') : null,
          [QUERY_PARAM]: query || null,
        },
        queryParamsHandling: 'merge',
        replaceUrl: true,
      });
    });
  }

  protected start(): void {
    void this.state.start();
  }

  protected pause(): void {
    void this.state.pause();
  }

  protected setMode(mode: FactoryMode): void {
    void this.state.setMode(mode);
  }

  protected reset(): void {
    void this.state.reset();
  }

  protected decide(decision: TaskDecision | CardDecision): void {
    const { taskId, uploads, ...request } = { uploads: undefined, ...decision };
    void this.state.decide(taskId, request, uploads ?? {});
  }

  /** The brand card: the person asks the designer for three variants of one item. */
  protected askVariants(ask: BrandVariantsAsk): void {
    void this.state.requestBrandVariants(ask.taskId, ask.request);
  }

  /** The brand card: the person takes a variant in place of its item. */
  protected chooseVariant(pick: BrandVariantPick): void {
    void this.state.chooseBrandVariant(pick.taskId, pick.choice);
  }

  protected prioritize(change: CardPriority): void {
    void this.state.setPriority(change.taskId, change.priority);
  }

  /** What each role can do, for the new task's form the person just opened. */
  protected async loadKinds(): Promise<void> {
    this.kinds.set(await this.state.loadTaskKinds());
  }

  protected async createTask(request: NewTaskRequest): Promise<void> {
    if (await this.state.createTask(request)) this.adding.set(false);
  }
}
