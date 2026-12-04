import { Component, input, output } from '@angular/core';
import { ButtonDirective } from 'primeng/button';
import { AlertMessage } from '@shared/ui/alert-message/alert-message';

/**
 * The foot of a dialog's form (DEF-UI-14): the request's message, the button that closes it and the
 * submit with the action's own word — busy while it runs, off until the form may be sent; an action
 * that destroys takes the danger look.
 */
@Component({
  selector: 'ht-dialog-footer',
  imports: [ButtonDirective, AlertMessage],
  template: `
    <ht-alert-message [text]="message()" />
    <div class="flex justify-end gap-3">
      <button pButton type="button" [outlined]="true" (click)="closed.emit()">
        {{ closeLabel() }}
      </button>
      <button
        pButton
        type="submit"
        [severity]="danger() ? 'danger' : undefined"
        [loading]="busy()"
        [disabled]="busy() || !ready()"
      >
        {{ submitLabel() }}
      </button>
    </div>
  `,
  host: { class: 'flex flex-col gap-4' },
})
export class DialogFooter {
  readonly submitLabel = input.required<string>();
  readonly closeLabel = input.required<string>();
  readonly ready = input(true);
  readonly busy = input(false);
  readonly danger = input(false);
  readonly message = input<string | null>(null);
  readonly closed = output<void>();
}
