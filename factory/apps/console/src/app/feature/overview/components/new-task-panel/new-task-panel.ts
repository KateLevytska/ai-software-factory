import { Component, input, model, output } from '@angular/core';
import { Button } from 'primeng/button';
import type { NewTaskRequest } from '@contracts';
import { NEW_TASK_TEXT } from '@shared/models/new-task.constants';
import type { NewTaskDependencyOption, NewTaskRoleOption } from '@shared/models/new-task.model';
import { NewTaskForm } from '@shared/ui/new-task-form/new-task-form';

/** A task a person adds on the board: the button, or the form once it is open. */
@Component({
  selector: 'fc-new-task-panel',
  imports: [Button, NewTaskForm],
  templateUrl: './new-task-panel.html',
})
export class NewTaskPanel {
  readonly open = model(false);
  readonly roles = input.required<NewTaskRoleOption[]>();
  readonly tasks = input.required<NewTaskDependencyOption[]>();
  /** The person opens the form: the page loads what the roles can do. */
  readonly opened = output<void>();
  readonly created = output<NewTaskRequest>();

  protected readonly text = NEW_TASK_TEXT;

  protected start(): void {
    this.opened.emit();
    this.open.set(true);
  }
}
