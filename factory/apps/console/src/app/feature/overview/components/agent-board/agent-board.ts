import { TaskState } from '@contracts';
import { Component, computed, inject, input, model, output, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { AgentRole, FactoryEvent, ProjectSummary, Run, Task } from '@contracts';
import { AppRoute } from '@core/routing/app-route.enum';
import type { AgentActivityViewModel } from '@shared/models/agent-activity.model';
import type { CardDecision, CardDecisionKind, CardPriority } from '@shared/models/board-card.model';
import { AgentMark } from '@shared/ui/agent-mark/agent-mark';
import { BoardCard } from '@shared/ui/board-card/board-card';
import { AGENT_BOARD_TEXT } from '../../models/agent-board.constants';
import { AgentBoardService } from '../../services/agent-board-service/agent-board-service';
import { toggleItem } from '@shared/utils/toggle-item.util';

/**
 * Jira-like board of the backlog (thesis 3.6). Every card shows the agent that owns
 * the task and either the agent working on it now (with a running timer) or why
 * nobody does: blocked by another task, queued behind its role, the factory paused.
 * A person can comment, send back, resume or reopen a task from its card. The strip
 * above shows what each agent does and what is next; choosing an agent shows its board.
 */
@Component({
  selector: 'fc-agent-board',
  imports: [AgentMark, BoardCard, RouterLink],
  templateUrl: './agent-board.html',
})
export class AgentBoard {
  readonly tasks = input.required<readonly Task[]>();
  readonly runs = input.required<readonly Run[]>();
  readonly activity = input.required<readonly AgentActivityViewModel[]>();
  readonly project = input.required<Pick<ProjectSummary, 'running' | 'limits' | 'concurrency'>>();
  /** The current time (ticking), for the timers of running work. */
  readonly now = input(Date.now());
  /** Live events: a card shows the tests a QA agent runs now. */
  readonly events = input<readonly FactoryEvent[]>([]);
  /** The agent whose board is shown; null shows every task. */
  readonly agent = model<AgentRole | null>(null);
  /** Task states whose cards are shown; empty shows every state (run-3, case 7). */
  readonly states = model<readonly TaskState[]>([]);
  /** Words a card must contain, in its text or the agents that did it (run-3, case 38). */
  readonly query = model('');
  readonly decided = output<CardDecision>();
  readonly prioritized = output<CardPriority>();

  private readonly board = inject(AgentBoardService);

  protected readonly text = AGENT_BOARD_TEXT;
  protected readonly backlogLink = ['/', AppRoute.Backlog];
  protected readonly archiveLink = ['/', AppRoute.Archive];
  /** Tasks of the chosen agent that wait in the backlog (CREATED), not on the board (case 20). */
  protected readonly backlog = computed(
    () => this.ofAgent().filter(task => task.state === TaskState.Created).length
  );
  /** The card whose comment form is open. */
  protected readonly commenting = signal<string | null>(null);

  protected readonly chips = computed(() =>
    this.board.buildChips({
      activity: this.activity(),
      tasks: this.tasks(),
      runs: this.runs(),
      project: this.project(),
      agent: this.agent(),
    })
  );

  /** The tasks of the chosen agent: it owns them or has run on them (reviewers, QA). */
  private readonly ofAgent = computed(() =>
    this.board.filterByAgent(this.tasks(), this.runs(), this.agent())
  );

  /** One chip per task state, always all of them, with the number of its cards. */
  protected readonly stateChips = computed(() =>
    this.board.buildStateChips(this.ofAgent(), this.states())
  );

  protected readonly columns = computed(() =>
    this.board.buildColumns(
      {
        tasks: this.tasks(),
        runs: this.runs(),
        project: this.project(),
        now: this.now(),
        events: this.events(),
      },
      { agent: this.agent(), states: this.states(), query: this.query() }
    )
  );

  /** Shows one agent's board; choosing it again (or "All agents") shows every task. */
  protected choose(role: AgentRole | null): void {
    this.agent.set(role === null || this.agent() === role ? null : role);
  }

  /** Adds a state to the filter or removes it; null clears the filter. */
  protected toggleState(state: TaskState | null): void {
    if (state === null) return this.states.set([]);
    this.states.update(chosen => toggleItem(chosen, state));
  }

  protected toggleComment(taskId: string): void {
    this.commenting.update(open => (open === taskId ? null : taskId));
  }

  protected decide(taskId: string, decision: { kind: CardDecisionKind; comment: string }): void {
    this.decided.emit({ taskId, ...decision });
    this.commenting.set(null);
  }
}
