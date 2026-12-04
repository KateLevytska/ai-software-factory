import { Component, computed, input, linkedSignal, output, signal } from '@angular/core';
import { Button } from 'primeng/button';
import { AgentRole, EFFORT_LEVELS, LabBase, REVIEWER_ROLES } from '@contracts';
import type {
  Effort,
  LabAgent,
  LabExperimentView,
  NewLabExperimentRequest,
  NewLabRunRequest,
  NewTaskRequest,
  Task,
} from '@contracts';
import { AGENT_ROLE_PRESENTATION } from '@shared/models/agent-role.constants';
import { NewTaskForm } from '@shared/ui/new-task-form/new-task-form';
import type { NewTaskRoleOption } from '@shared/models/new-task.model';
import { FULLSTACK_OPTION, LAUNCHER_TEXT, MODEL_CATALOGUE, NEW_TASK_OPTION } from '../../models/lab.constants';
import type { LabTaskOption } from '../../models/lab.model';
import { listBaseOptions } from '../../utils/list-base-options.util';
import { readBaseChoice } from '../../utils/read-base-choice.util';

/**
 * Starts one agent on one task: a backlog task it can take, or a task the person writes for it
 * here. A reviewer takes no task of its own; it judges a task's work.
 */
@Component({
  selector: 'fc-lab-launcher',
  imports: [Button, NewTaskForm],
  templateUrl: './lab-launcher.html',
})
export class LabLauncher {
  readonly agents = input.required<readonly LabAgent[]>();
  /** Backlog tasks, for their titles and states. */
  readonly tasks = input<readonly Task[]>([]);
  /** The lab's experiments: a written task may start from one's branch. */
  readonly experiments = input<readonly LabExperimentView[]>([]);
  readonly launched = output<NewLabExperimentRequest | NewLabRunRequest>();

  protected readonly text = LAUNCHER_TEXT;
  protected readonly newTaskOption = NEW_TASK_OPTION;
  protected readonly efforts = EFFORT_LEVELS;
  protected readonly effort = signal<Effort | null>(null);
  /** Empty: the role's own model. */
  protected readonly model = signal('');
  protected readonly withReview = signal(false);
  protected readonly withQa = signal(false);
  /** Every model the project's roles use: the choice for a step. */
  protected readonly modelOptions = computed(() =>
    [...new Set([...MODEL_CATALOGUE, ...this.agents().map(agent => agent.model)])].sort()
  );
  protected readonly baseOptions = computed(() => listBaseOptions(this.experiments()));
  /** Where a written task's code starts: the skeleton unless the person chooses otherwise. */
  protected readonly base = signal<string>(LabBase.Skeleton);

  /** Full stack is a plan over two agents, not an agent: chosen in the same select. */
  protected readonly fullstack = signal(false);
  protected readonly fullstackOption = FULLSTACK_OPTION;
  protected readonly frontendKind = signal('');
  protected readonly fullstackAvailable = computed(
    () =>
      this.agents().some(agent => agent.role === AgentRole.BackendAgent) &&
      this.agents().some(agent => agent.role === AgentRole.FrontendAgent)
  );
  protected readonly frontendKinds = computed(
    () => this.agents().find(agent => agent.role === AgentRole.FrontendAgent)?.kinds ?? []
  );
  /** The chosen agent stays chosen while the lab is read again. */
  protected readonly role = linkedSignal<readonly LabAgent[], AgentRole | null>({
    source: this.agents,
    computation: (agents, previous) =>
      agents.find(agent => agent.role === previous?.value)?.role ?? agents[0]?.role ?? null,
  });
  private readonly agent = computed(() => this.agents().find(agent => agent.role === this.role()));
  protected readonly isReviewer = computed(() => {
    const role = this.role();
    return role !== null && REVIEWER_ROLES.includes(role);
  });
  protected readonly agentOptions = computed(() =>
    this.agents().map(agent => ({
      role: agent.role,
      label: `${AGENT_ROLE_PRESENTATION[agent.role].label} · ${agent.model}`,
    }))
  );
  protected readonly taskOptions = computed<LabTaskOption[]>(() => {
    const byId = new Map(this.tasks().map(task => [task.id, task]));
    return (this.agent()?.taskIds ?? []).map(id => ({
      id,
      label: `${id} · ${byId.get(id)?.title ?? ''} · ${byId.get(id)?.state ?? ''}`,
    }));
  });
  /** The chosen task stays chosen while it is still one the agent can take. */
  protected readonly taskId = linkedSignal<readonly LabTaskOption[], string>({
    source: this.taskOptions,
    computation: (options, previous) => this.keepTask(options, previous?.value),
  });
  protected readonly writing = computed(() => this.taskId() === NEW_TASK_OPTION);
  /** The new-task form offers the chosen agent only. */
  protected readonly formRoles = computed<NewTaskRoleOption[]>(() => {
    const agent = this.agent();
    return agent
      ? [{ role: agent.role, label: AGENT_ROLE_PRESENTATION[agent.role].label, kinds: agent.kinds }]
      : [];
  });
  protected readonly formHeading = computed(
    () => `${this.text.newTaskHeading} ${this.formRoles()[0]?.label ?? ''}`
  );

  protected chooseRole(value: string): void {
    const fullstack = value === FULLSTACK_OPTION;
    this.fullstack.set(fullstack);
    const role = fullstack ? AgentRole.BackendAgent : value;
    this.role.set(this.agents().find(agent => agent.role === role)?.role ?? null);
    if (fullstack) this.taskId.set(NEW_TASK_OPTION);
  }

  protected chooseEffort(value: string): void {
    this.effort.set(this.efforts.find(level => level === value) ?? null);
  }

  /** Runs the agent on the chosen backlog task. */
  protected run(): void {
    const role = this.role();
    if (!role || this.writing()) return;
    this.launched.emit(this.withPlan({ sourceTaskId: this.taskId(), start: this.step(role) }));
  }

  /** Creates the written task in the lab and runs the agent on it. */
  protected createAndRun(task: NewTaskRequest): void {
    this.launched.emit(
      this.withPlan({ task, base: readBaseChoice(this.base()), start: this.step(task.role) })
    );
  }

  private step(role: AgentRole) {
    return { role, effort: this.effort(), model: this.model() || null };
  }

  /** With a review or QA ticked, the autopilot carries the experiment on after the agent. */
  private withPlan(request: NewLabExperimentRequest): NewLabExperimentRequest | NewLabRunRequest {
    const plan = {
      review: this.withReview(),
      qa: this.withQa(),
      model: this.model() || null,
      ...(this.fullstack() ? { fullstack: { frontendKind: this.frontendKind() || this.frontendKinds()[0] || '' } } : {}),
    };
    const plain = this.isReviewer() || (!plan.review && !plan.qa && !plan.fullstack);
    return plain ? request : { ...request, plan };
  }

  private keepTask(options: readonly LabTaskOption[], previous: string | undefined): string {
    const writable = !this.isReviewer();
    if (previous === NEW_TASK_OPTION && writable) return previous;
    if (previous !== undefined && options.some(option => option.id === previous)) return previous;
    return options[0]?.id ?? (writable ? NEW_TASK_OPTION : '');
  }
}
