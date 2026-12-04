import { ChangeDetectionStrategy, Component, effect, inject, input, output, signal } from '@angular/core';
import { FormField, form, maxLength, submit, validate } from '@angular/forms/signals';
import { Dialog } from 'primeng/dialog';
import { toProblem } from '../../core/api/api-error';
import { DeskApi } from '../../core/api/bookings.api';
import type { Booking } from '../../core/api/models';
import { ProductConfigStore } from '../../core/config/product-config';
import { FieldError } from '../../shared/field-error';

/** Rejecting a booking with a reason the customer sees. */
@Component({
  selector: 'ht-reject-dialog',
  imports: [Dialog, FormField, FieldError],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <p-dialog
      [visible]="!!booking()"
      (visibleChange)="!$event && closed.emit()"
      [modal]="true"
      header="Відхилити бронювання"
      [style]="{ width: 'min(30rem, calc(100vw - 2rem))' }"
    >
      @if (booking(); as b) {
        <form class="space-y-4" novalidate (submit)="send($event)" data-testid="reject-form">
          <p class="text-muted text-sm">{{ b.reference }} · {{ b.guest.name }}. Гість побачить причину в бронюванні та в листі.</p>
          <div>
            <textarea
              id="reject-reason"
              class="yc-input min-h-28"
              placeholder="Причина відхилення"
              aria-label="Причина відхилення"
              [formField]="form.reason"
              aria-describedby="reject-reason-error"
            ></textarea>
            <ht-field-error [field]="form.reason" errorId="reject-reason-error" />
          </div>
          @if (problem()) {
            <p class="border-danger text-danger border px-3 py-2 text-sm" role="alert">{{ problem() }}</p>
          }
          <div class="flex justify-end gap-2">
            <button type="button" class="yc-btn-outline" (click)="closed.emit()">Скасувати</button>
            <button type="submit" class="yc-btn" [disabled]="form().submitting()">Відхилити</button>
          </div>
        </form>
      }
    </p-dialog>
  `,
})
export class RejectDialog {
  private readonly desk = inject(DeskApi);
  private readonly max = inject(ProductConfigStore).config.fields.rejectionReasonMax;
  readonly booking = input<Booking | null>(null);
  readonly rejected = output<Booking>();
  readonly closed = output<void>();

  private readonly model = signal({ reason: '' });
  protected readonly form = form(this.model, (path) => {
    validate(path.reason, ({ value }) =>
      value().trim() ? undefined : { kind: 'required', message: 'Напишіть причину відхилення: її побачить гість' },
    );
    maxLength(path.reason, this.max, { message: `Причина має містити не більше ${this.max} символів` });
  });
  protected readonly problem = signal('');

  constructor() {
    effect(() => {
      if (this.booking()) {
        this.model.set({ reason: '' });
        this.form().reset();
        this.problem.set('');
      }
    });
  }

  protected async send(event: Event): Promise<void> {
    event.preventDefault();
    const booking = this.booking();
    if (!booking) return;
    await submit(this.form, async () => {
      try {
        this.rejected.emit(await this.desk.reject(booking.id, this.model().reason.trim()));
        return undefined;
      } catch (error) {
        const problem = toProblem(error);
        if (problem.fields['reason']) return { kind: 'server', message: problem.fields['reason'], fieldTree: this.form.reason };
        this.problem.set(problem.message);
        return undefined;
      }
    });
  }
}
