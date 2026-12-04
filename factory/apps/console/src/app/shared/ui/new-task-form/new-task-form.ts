import { Component, computed, effect, input, output, signal } from '@angular/core';
import { Button } from 'primeng/button';
import type { AgentRole, NewTaskRequest, TaskPriority } from '@contracts';
import {
  DEFAULT_PRIORITY,
  PRIORITY_TEXT,
  TASK_PRIORITY_OPTIONS,
} from '@shared/models/task-priority.constants';
import { NEW_TASK_TEXT } from '@shared/models/new-task.constants';
import type { NewTaskDependencyOption, NewTaskRoleOption } from '@shared/models/new-task.model';
import { readSelectedValues } from '@shared/utils/read-selected-values.util';

/**
 * A person adds a task for one agent (thesis 2.4.2: the same cycle as a backlog
 * task): the agent, the kind of work that selects its skills, what and why, the
 * acceptance criteria, what it waits for and its priority. The Agent lab uses it
 * for a task of the one agent it tries.
 */
@Component({
  selector: 'fc-new-task-form',
  imports: [Button],
  templateUrl: './new-task-form.html',
})
export class NewTaskForm {
  readonly roles = input.required<readonly NewTaskRoleOption[]>();
  /** Tasks the new one may wait for; without any the form asks for no dependencies (Agent lab). */
  readonly tasks = input<readonly NewTaskDependencyOption[]>([]);
  readonly heading = input<string>(NEW_TASK_TEXT.heading);
  readonly intro = input<string>(NEW_TASK_TEXT.intro);
  readonly submitLabel = input<string>(NEW_TASK_TEXT.create);
  readonly created = output<NewTaskRequest>();
  readonly cancelled = output<void>();

  protected readonly text = NEW_TASK_TEXT;
  protected readonly priorityText = PRIORITY_TEXT;
  protected readonly priorities = TASK_PRIORITY_OPTIONS;

  protected readonly role = signal<AgentRole | null>(null);
  protected readonly kind = signal('');
  protected readonly title = signal('');
  protected readonly description = signal('');
  protected readonly criteriaText = signal('');
  protected readonly dependsOn = signal<readonly string[]>([]);
  protected readonly priority = signal<TaskPriority>(DEFAULT_PRIORITY);

  protected readonly kinds = computed(
    () => this.roles().find(role => role.role === this.role())?.kinds ?? []
  );
  private readonly criteria = computed(() =>
    this.criteriaText()
      .split('\n')
      .map(line => line.replace(/^\s*[-*\d.)]+\s*/, '').trim())
      .filter(Boolean)
  );
  /** What still blocks the form, as one line. */
  protected readonly missingText = computed(() => this.missing().join(', '));
  protected readonly missing = computed<string[]>(() => {
    const fields = this.text.fields;
    const checks: readonly (readonly [boolean, string])[] = [
      [!this.kind(), fields.kind],
      [!this.title().trim(), fields.title],
      [!this.description().trim(), fields.description],
      [!this.criteria().length, fields.criteria],
    ];
    return checks.filter(([isMissing]) => isMissing).map(([, field]) => field);
  });

  constructor() {
    // The first agent is chosen, again when the offered agents change (Agent lab); a new agent
    // starts with its first kind of work.
    effect(() => {
      const roles = this.roles();
      if (!roles.some(option => option.role === this.role())) this.role.set(roles[0]?.role ?? null);
    });
    effect(() => this.kind.set(this.kinds()[0] ?? ''));
  }

  protected chooseRole(value: string): void {
    this.role.set(this.roles().find(role => role.role === value)?.role ?? null);
  }

  protected choosePriority(value: string): void {
    this.priority.set(
      this.priorities.find(priority => priority.value === value)?.value ?? DEFAULT_PRIORITY
    );
  }

  protected chooseDependencies(select: HTMLSelectElement): void {
    this.dependsOn.set(readSelectedValues(select));
  }

  protected create(): void {
    const role = this.role();
    if (!role || this.missing().length) return;
    this.created.emit({
      role,
      kind: this.kind(),
      title: this.title().trim(),
      description: this.description().trim(),
      acceptanceCriteria: this.criteria(),
      dependsOn: this.dependsOn(),
      priority: this.priority(),
    });
  }
}
