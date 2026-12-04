import { ChangeDetectionStrategy, Component, effect, inject, input, output, signal } from '@angular/core';
import { FormField, form, maxLength, submit, validate } from '@angular/forms/signals';
import { Dialog } from 'primeng/dialog';
import { toProblem } from '../core/api/api-error';
import { BookingsApi } from '../core/api/bookings.api';
import type { Booking } from '../core/api/models';
import { ProductConfigStore } from '../core/config/product-config';
import { starsLabel } from '../core/format/format';
import { FieldError } from './field-error';
import { Icon } from './icon';

/** One review of a stay after check-out: stars and a comment, both optional; it cannot be changed. */
@Component({
  selector: 'ht-review-dialog',
  imports: [Dialog, FormField, FieldError, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <p-dialog
      [visible]="!!booking()"
      (visibleChange)="!$event && closed.emit()"
      [modal]="true"
      header="Відгук про проживання"
      [style]="{ width: 'min(30rem, calc(100vw - 2rem))' }"
    >
      @if (booking(); as b) {
        <form class="space-y-4" novalidate (submit)="send($event)" data-testid="review-form">
          <p class="text-muted text-sm">{{ b.hotel.name }}. Відгук публікується одразу, і змінити його потім не можна.</p>
          <fieldset>
            <legend class="sr-only">Оцінка</legend>
            <div class="flex gap-1" role="radiogroup" aria-label="Оцінка">
              @for (value of scale; track value) {
                <button
                  type="button"
                  role="radio"
                  class="p-1"
                  [attr.aria-checked]="model().stars === value"
                  [attr.aria-label]="stars(value)"
                  [class.text-line]="(model().stars ?? 0) < value"
                  (click)="setStars(value)"
                >
                  <ht-icon name="star-fill" size="1.75rem" />
                </button>
              }
            </div>
            <p class="text-muted mt-1 text-xs" aria-live="polite">{{ model().stars ? stars(model().stars!) : 'Без оцінки' }}</p>
          </fieldset>
          <div>
            <textarea
              id="review-comment"
              class="yc-input min-h-28"
              placeholder="Коментар (необовʼязково)"
              aria-label="Коментар"
              [formField]="form.comment"
              aria-describedby="review-comment-error"
            ></textarea>
            <ht-field-error [field]="form.comment" errorId="review-comment-error" />
          </div>
          @if (problem()) {
            <p class="border-danger text-danger border px-3 py-2 text-sm" role="alert">{{ problem() }}</p>
          }
          <div class="flex justify-end gap-2">
            <button type="button" class="yc-btn-outline" (click)="closed.emit()">Скасувати</button>
            <button type="submit" class="yc-btn" [disabled]="form().submitting()">Опублікувати</button>
          </div>
        </form>
      }
    </p-dialog>
  `,
})
export class ReviewDialog {
  private readonly api = inject(BookingsApi);
  private readonly config = inject(ProductConfigStore).config;
  readonly booking = input<Booking | null>(null);
  readonly saved = output<Booking>();
  readonly closed = output<void>();

  protected readonly scale = Array.from(
    { length: this.config.fields.ratingMax - this.config.fields.ratingMin + 1 },
    (_, i) => this.config.fields.ratingMin + i,
  );
  protected readonly stars = (count: number) => `${starsLabel(count)} з ${this.config.fields.ratingMax}`;
  protected readonly model = signal<{ stars: number | null; comment: string }>({ stars: null, comment: '' });
  protected readonly form = form(this.model, (path) => {
    maxLength(path.comment, this.config.fields.reviewCommentMax, {
      message: `Коментар має містити не більше ${this.config.fields.reviewCommentMax} символів`,
    });
    validate(path.comment, ({ value, valueOf }) =>
      !value().trim() && valueOf(path.stars) === null ? { kind: 'empty', message: 'Поставте оцінку або напишіть коментар' } : undefined,
    );
  });
  protected readonly problem = signal('');

  constructor() {
    effect(() => {
      if (this.booking()) {
        this.model.set({ stars: null, comment: '' });
        this.form().reset();
        this.problem.set('');
      }
    });
  }

  protected setStars(value: number): void {
    this.model.update((model) => ({ ...model, stars: model.stars === value ? null : value }));
  }

  protected async send(event: Event): Promise<void> {
    event.preventDefault();
    const booking = this.booking();
    if (!booking) return;
    await submit(this.form, async () => {
      try {
        const { stars, comment } = this.model();
        this.saved.emit(await this.api.review(booking.id, { stars, comment: comment.trim() || null }));
        return undefined;
      } catch (error) {
        const problem = toProblem(error);
        this.problem.set(Object.values(problem.fields)[0] ?? problem.message);
        return undefined;
      }
    });
  }
}
