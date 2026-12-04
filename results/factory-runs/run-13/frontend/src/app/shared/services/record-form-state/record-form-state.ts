import { Signal, computed, signal } from '@angular/core';
import { RequestState } from '@core/errors/request-state';
import type { AppError } from '@core/errors/app-error.model';
import type { Photo } from '@shared/api/generated/api-models';
import type { FormSaveStatus } from '@shared/models/form-save-status.model';
import { findSaveFailure } from '@shared/utils/find-save-failure.util';
import { LeaveQuestion } from '../leave-question/leave-question';
import { PhotoQueueState } from '../photo-queue-state/photo-queue-state';

/** What a record's form state needs from its page (the record's own values, rules and words). */
export interface RecordFormOptions<Model, Refusals extends object> {
  /** The record's stored photos in order; none for a new one. */
  readonly storedPhotos: Signal<readonly Photo[]>;
  /** What the form opened with: the record's values, or an empty form. */
  readonly initial: Signal<Model>;
  /** What the form holds now. */
  readonly model: Signal<Model>;
  readonly isSame: (first: Model, second: Model) => boolean;
  /** The fields the server refused, from the failed save and the values that were sent. */
  readonly describeRefusals: (error: AppError | null, sent: Model | null) => Refusals;
  /** What the form says of a refusal that names no field of it. */
  readonly failureText: string;
}

/**
 * What a record's form page keeps about saving (DEF-FORM-03, UC-19, UC-20): the photos' queue, the
 * one save request with the server's refusals at their fields and its status for the form's footer,
 * and the question before leaving with unsaved changes — fields or photos. Created in the page,
 * which owns its life: an upload and the request end with it (FE-STATE-03).
 */
export class RecordFormState<Model, Refusals extends object> {
  readonly photos: PhotoQueueState;
  readonly saving = new RequestState();
  readonly leaving = new LeaveQuestion();
  readonly refusals: Signal<Refusals>;
  readonly saveStatus: Signal<FormSaveStatus>;
  private readonly sent = signal<Model | null>(null);
  private readonly saved = signal(false);
  private readonly dirty: Signal<boolean>;

  constructor(options: RecordFormOptions<Model, Refusals>) {
    this.photos = new PhotoQueueState(options.storedPhotos);
    this.refusals = computed(() => options.describeRefusals(this.saving.error(), this.sent()));
    this.saveStatus = computed(() => ({
      pending: this.saving.busy(),
      failure: findSaveFailure(
        this.saving,
        Object.keys(this.refusals()).length,
        options.failureText
      ),
    }));
    this.dirty = computed(
      () =>
        !this.saved() &&
        (!options.isSame(options.model(), options.initial()) || this.photos.dirty())
    );
  }

  /** The route guard's answer: a form with unsaved changes asks first. */
  confirmLeave(): boolean | Promise<boolean> {
    return this.leaving.guard(this.dirty());
  }

  /** The values the save sends, kept to show what the server refused at the fields that still hold them. */
  markSent(values: Model): void {
    this.sent.set(values);
  }

  /** The save went through: nothing is unsaved any more. */
  markSaved(): void {
    this.saved.set(true);
    this.photos.markSaved();
  }
}
