import { Component, computed, input, linkedSignal, output, signal } from '@angular/core';
import { Button } from 'primeng/button';
import { EFFORT_LEVELS, LabBase, REVIEWER_ROLES } from '@contracts';
import type { AgentPromptTexts, AgentRole, Effort, LabStepRequest } from '@contracts';
import { AgentMark } from '@shared/ui/agent-mark/agent-mark';
import {
  CODE_TEXT,
  EXPERIMENT_TEXT,
  LAB_TEXT,
  LAUNCHER_TEXT,
  PROMPT_EDITOR_TEXT,
} from '../../models/lab.constants';
import { ExperimentCode } from '../experiment-code/experiment-code';
import { PromptEditor } from '../prompt-editor/prompt-editor';
import { RunDetails, type IncorrectFinding } from '../run-details/run-details';
import type { LabAgentOption, LabBaseOption, LabExperimentCard } from '../../models/lab.model';

/**
 * One experiment: every agent that worked on its task, in order, with what it cost and what the
 * checks and reviewers said; and the next agent to add to the same work.
 */
@Component({
  selector: 'fc-experiment-card',
  imports: [Button, AgentMark, RunDetails, PromptEditor, ExperimentCode],
  templateUrl: './experiment-card.html',
})
export class ExperimentCard {
  readonly card = input.required<LabExperimentCard>();
  /** The next agent's prompt the person asked to see; null while it is not open. */
  readonly draftPrompt = input<AgentPromptTexts | null>(null);
  /** Changes with every state-relevant event: the code view reads the branch again. */
  readonly version = input(0);
  readonly next = output<LabStepRequest>();
  readonly stopped = output<void>();
  /** The person wants to read the next agent's prompt before it runs. */
  readonly promptRequested = output<LabStepRequest>();
  readonly promptDismissed = output<void>();
  readonly incorrect = output<IncorrectFinding & { readonly runId: string }>();
  /** true: serve this experiment in Product preview; false: main again. */
  readonly served = output<boolean>();
  /** Where a drafted task's code may start (skeleton, an experiment's branch, main). */
  readonly baseOptions = input<readonly LabBaseOption[]>([]);
  /** The person runs the analyst's drafted task as an experiment of its own, from this base. */
  readonly adopted = output<string>();
  /** The person confirmed deleting the experiment. */
  readonly deleted = output<void>();

  protected readonly text = EXPERIMENT_TEXT;
  protected readonly qaNote = LAB_TEXT.qaNote;
  protected readonly effortText = LAUNCHER_TEXT;
  protected readonly promptText = PROMPT_EDITOR_TEXT;
  protected readonly codeText = CODE_TEXT;
  protected readonly efforts = EFFORT_LEVELS;
  protected readonly effort = signal<Effort | null>(null);
  /** Deleting asks once more in the card: it removes the runs, the worktree and the branch. */
  protected readonly confirmingDelete = signal(false);
  /** The drafted task starts on the skeleton unless the person picks another base. */
  protected readonly draftBase = signal<string>(LabBase.Skeleton);

  private readonly agents = computed(() => this.card().agents);
  /** The next agent stays chosen while the lab is read again. */
  protected readonly role = linkedSignal<readonly LabAgentOption[], AgentRole | null>({
    source: this.agents,
    computation: (agents, previous) =>
      agents.find(agent => agent.role === previous?.value)?.role ?? agents[0]?.role ?? null,
  });
  protected readonly isReviewer = computed(() => {
    const role = this.role();
    return role !== null && REVIEWER_ROLES.includes(role);
  });
  protected readonly origin = computed(() => {
    const source = this.card().sourceTaskId;
    return source ? `${this.text.copyOf} ${source}` : this.text.ownTask;
  });

  protected askDelete(): void {
    this.confirmingDelete.set(true);
  }

  protected cancelDelete(): void {
    this.confirmingDelete.set(false);
  }

  protected chooseRole(value: string): void {
    this.role.set(this.agents().find(agent => agent.role === value)?.role ?? null);
  }

  protected chooseEffort(value: string): void {
    this.effort.set(this.efforts.find(level => level === value) ?? null);
  }

  protected runNext(): void {
    const request = this.describeNext();
    if (request) this.next.emit(request);
  }

  /** Runs the next agent with the prompt the person edited. */
  protected runWithPrompt(prompt: AgentPromptTexts): void {
    const request = this.describeNext();
    if (request) this.next.emit({ ...request, prompt });
  }

  protected showPrompt(): void {
    const request = this.describeNext();
    if (request) this.promptRequested.emit(request);
  }

  protected judge(runId: string, finding: IncorrectFinding): void {
    this.incorrect.emit({ ...finding, runId });
  }

  private describeNext(): LabStepRequest | null {
    const role = this.role();
    return role ? { role, effort: this.isReviewer() ? null : this.effort() } : null;
  }
}
