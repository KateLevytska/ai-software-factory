import { DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Observable } from 'rxjs';
import { AppError } from './app-error.model';
import { describeRequestFailure } from './describe-request-failure.util';
import { FailureTexts } from './failure-texts.model';
import { toAppError } from './to-app-error';

/** What a page does with a request's answer. */
export interface RequestHandlers<T> {
  readonly texts: FailureTexts;
  readonly done?: (value: T) => void;
  /** What the page does besides showing the text: a 409 that makes it read the data again, a dialog it closes. */
  readonly failed?: (error: AppError) => void;
}

/**
 * One request of a page and what the person sees of it (FE-ERR-03, FE-ERR-05): busy while it runs
 * (a second press sends nothing), the server's field errors on their fields, else one message in the
 * page's words. Created in the page (it binds its subscription to the page's life), so no page
 * writes `subscribe` and `takeUntilDestroyed` by hand (run-8: six ways, 20 hand-written subscriptions).
 */
export class RequestState {
  private readonly destroyRef = inject(DestroyRef);
  private readonly busyState = signal(false);
  private readonly fieldErrorsState = signal<Readonly<Record<string, string>>>({});
  private readonly messageState = signal<string | null>(null);
  private readonly errorState = signal<AppError | null>(null);

  readonly busy = this.busyState.asReadonly();
  readonly fieldErrors = this.fieldErrorsState.asReadonly();
  readonly message = this.messageState.asReadonly();
  /** The failure itself, for a page whose text names a number of it (the attempts left, the minutes to wait). */
  readonly error = this.errorState.asReadonly();

  /** Forgets the last failure, for a page that asks again about another thing: its old message must not show there. */
  reset(): void {
    if (this.busyState()) return;
    this.fieldErrorsState.set({});
    this.messageState.set(null);
    this.errorState.set(null);
  }

  run<T>(request: Observable<T>, handlers: RequestHandlers<T>): void {
    if (this.busyState()) return;
    this.busyState.set(true);
    this.fieldErrorsState.set({});
    this.messageState.set(null);
    this.errorState.set(null);
    request.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: value => {
        this.busyState.set(false);
        handlers.done?.(value);
      },
      error: (error: unknown) => this.fail(toAppError(error), handlers),
    });
  }

  private fail(error: AppError, handlers: RequestHandlers<never>): void {
    this.busyState.set(false);
    this.errorState.set(error);
    const onFields = Object.keys(error.fieldErrors).length > 0;
    this.fieldErrorsState.set(error.fieldErrors);
    this.messageState.set(onFields ? null : describeRequestFailure(error, handlers.texts));
    handlers.failed?.(error);
  }
}
