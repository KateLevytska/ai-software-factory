import { HttpStatusCode } from '@angular/common/http';
import { computed, effect, inject, signal, untracked } from '@angular/core';
import { RequestState } from '@core/errors/request-state';
import type { FailureTexts } from '@core/errors/failure-texts.model';
import type { Observable } from 'rxjs';
import { ToastService } from '../toast-service/toast-service';

/** What a removal says when it is refused or fails, and what the page does when the item is gone already. */
export interface RemovalOptions {
  /** The title of the toast of a refused deletion. */
  readonly refusedTitle: string;
  /** The item is gone already (404): the page reads its list again. */
  readonly gone: () => void;
}

/**
 * The question before a deletion and its request (DEF-UI-14, BKG-RES-003): the page opens its
 * `ht-confirm-dialog` while `asking()`; ×, Escape, a click outside and «Скасувати» close it and delete
 * nothing; «Видалити» sends the request, busy until the answer. A refused or failed deletion closes
 * the question and says why in a toast; a success goes to the page's `done`. Created in the page.
 */
export class RemovalQuestion<T> {
  private readonly toast = inject(ToastService);
  private readonly pendingState = signal<T | null>(null);
  /** The item the question is about; none: no question is open. */
  readonly pending = this.pendingState.asReadonly();
  readonly asking = computed(() => this.pendingState() !== null);
  readonly request = new RequestState();

  constructor(private readonly options: RemovalOptions) {
    effect(() => {
      const message = this.request.message();
      if (message === null) return;
      untracked(() => {
        this.toast.showError(this.options.refusedTitle, { detail: message });
        this.pendingState.set(null);
        if (this.request.error()?.status === HttpStatusCode.NotFound) this.options.gone();
      });
    });
  }

  ask(item: T): void {
    this.pendingState.set(item);
  }

  /** The dialog closed itself: nothing is deleted, unless the request is already on its way. */
  close(open: boolean): void {
    if (!open && !this.request.busy()) this.pendingState.set(null);
  }

  /** Sends the deletion of the item the question is about; `done` runs once it is deleted. */
  confirm(
    remove: (item: T) => Observable<void>,
    texts: (item: T) => FailureTexts,
    done: (item: T) => void
  ): void {
    const item = this.pendingState();
    if (item === null || this.request.busy()) return;
    this.request.run(remove(item), {
      texts: texts(item),
      done: () => {
        this.pendingState.set(null);
        done(item);
      },
    });
  }
}
