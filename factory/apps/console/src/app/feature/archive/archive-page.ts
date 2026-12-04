import { Component, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { TaskState, type AgentRole } from '@contracts';
import { AppRoute } from '@core/routing/app-route.enum';
import { buildTaskDetailsUrl } from '@core/routing/app-routes.constants';
import { FactoryStateService } from '@core/state/factory-state-service/factory-state-service';
import { AGENT_ROLE_PRESENTATION } from '@shared/models/agent-role.constants';
import { isMatchingTask } from '@shared/utils/is-matching-task.util';
import { listNewestTasks } from '@shared/utils/list-newest-tasks.util';
import { ARCHIVE_TEXT } from './models/archive.constants';

/**
 * Every done task, the newest first: the board's Done column shows only the last few (24.11).
 * Found by its id or words of its title, narrowed to one agent.
 */
@Component({
  selector: 'fc-archive-page',
  imports: [DatePipe, RouterLink],
  // The page is the flex column itself: its states are top-level guards (FE-CQ-03).
  host: { class: 'flex flex-col gap-6' },
  templateUrl: './archive-page.html',
})
export class ArchivePage {
  private readonly state = inject(FactoryStateService);

  protected readonly text = ARCHIVE_TEXT;
  protected readonly home = ['/', AppRoute.Home];
  protected readonly loaded = computed(() => this.state.snapshot() !== null);
  protected readonly query = signal('');
  protected readonly role = signal<AgentRole | null>(null);

  private readonly done = computed(() =>
    listNewestTasks(this.state.tasks().filter(task => task.state === TaskState.Done))
  );
  /** The agents with done tasks, for the filter. */
  protected readonly roles = computed(() =>
    [...new Set(this.done().map(task => task.role))].map(role => ({
      role,
      label: AGENT_ROLE_PRESENTATION[role].label,
    }))
  );
  protected readonly rows = computed(() =>
    this.done()
      .filter(task => this.role() === null || task.role === this.role())
      .filter(task => isMatchingTask(task, this.query(), this.state.runs()))
      .map(task => ({
        id: task.id,
        title: task.title,
        role: AGENT_ROLE_PRESENTATION[task.role].label,
        doneAt: task.updatedAt,
        url: buildTaskDetailsUrl(task.id),
      }))
  );
  protected readonly counter = computed(() =>
    this.text.count(this.rows().length, this.done().length)
  );

  protected chooseRole(value: string): void {
    this.role.set(this.roles().find(option => option.role === value)?.role ?? null);
  }
}
