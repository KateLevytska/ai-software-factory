import { Component, computed, input, model, output } from '@angular/core';
import { Button } from 'primeng/button';
import { Dialog } from 'primeng/dialog';

/**
 * Dialog content shell; the page opens it and handles the result (FE-SPLIT-04). Two one-word buttons
 * (DEF-UI-14): the cancel one, which closes without acting as the ×, Escape and a click outside do,
 * and the confirming one, in the danger look when it destroys. It lies over the page
 * (`appendTo="body"`) with the page's colours (`on-canvas`), so a photo page's scrim never paints it
 * (DEF-DS-05), and is wide enough for a field's calendar in its flow (DEF-UI-13).
 */
@Component({
  selector: '__prefix__-__name__-dialog',
  imports: [Dialog, Button],
  templateUrl: './__name__-dialog.html',
})
export class __Name__Dialog {
  readonly visible = model(false);
  readonly header = input.required<string>();
  readonly confirmLabel = input.required<string>();
  /** «Скасувати»; «Назад» when the action itself is «Скасувати», so the two never read the same. */
  readonly cancelLabel = input.required<string>();
  /** The accessible name of the ×. */
  readonly closeLabel = input.required<string>();
  /** The action destroys something (cancel a booking, archive): the danger look. */
  readonly destructive = input(false);
  readonly confirmed = output<void>();

  protected readonly severity = computed(() => (this.destructive() ? 'danger' : 'primary'));

  protected confirm(): void {
    this.confirmed.emit();
    this.visible.set(false);
  }

  protected close(): void {
    this.visible.set(false);
  }
}
