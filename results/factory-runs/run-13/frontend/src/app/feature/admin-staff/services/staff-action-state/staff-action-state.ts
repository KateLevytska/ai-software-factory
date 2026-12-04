import { LOCALE_ID, Signal, computed, effect, inject, signal, untracked } from '@angular/core';
import { StaffRole, StaffStatus } from '@shared/api/generated/api-models';
import { RequestState } from '@core/errors/request-state';
import { ConfirmDialogVariant } from '@shared/models/confirm-dialog-variant.enum';
import { ToastService } from '@shared/services/toast-service/toast-service';
import { findPluralNoun } from '@shared/utils/find-plural-noun.util';
import {
  ACCOUNT_WORDS,
  STAFF_ACTION_TEXT,
  STAFF_REFUSAL_TEXT,
} from '../../models/admin-staff.constants';
import { StaffAction } from '../../models/staff-action.enum';
import type { StaffRowViewModel } from '../../models/staff.model';
import { describeStaffRefusal } from '../../utils/describe-staff-refusal.util';
import { StaffService } from '../staff-service/staff-service';

/**
 * The page's actions on the chosen accounts (UC-21): the question that is open, the request it sends
 * and what the person sees of the result (FE-ERR-03, FE-ERR-05). A done action says so in a toast, clears
 * the choice and reads the list again; a refusal (oneself, the last active admin, an archived account)
 * or any other failure closes the question, says why in a toast and changes nothing (AC-4). Created in
 * the page, which binds its request to the page's life.
 */
export class StaffActionState {
  private readonly service = inject(StaffService);
  private readonly toast = inject(ToastService);
  private readonly locale = inject(LOCALE_ID);

  /** The action whose question is open; none: no question is open. */
  private readonly pendingAction = signal<StaffAction | null>(null);
  readonly pending = this.pendingAction.asReadonly();
  readonly request = new RequestState();
  readonly asking = computed(() => this.pending() !== null);
  readonly variant = computed(() =>
    this.pending() === StaffAction.Archive
      ? ConfirmDialogVariant.Danger
      : ConfirmDialogVariant.Default
  );
  readonly question = computed(() => {
    const copy = STAFF_ACTION_TEXT[this.pending() ?? StaffAction.Block];
    const count = this.rows().length;
    const noun = findPluralNoun(ACCOUNT_WORDS, count, this.locale);
    return {
      title: copy.title,
      word: copy.word,
      text: copy.question(count, noun, this.rows()[0]?.label ?? ''),
    };
  });

  /** `rows` are the chosen accounts; `done` runs once the server has changed them. */
  constructor(
    private readonly rows: Signal<readonly StaffRowViewModel[]>,
    private readonly done: () => void
  ) {
    effect(() => {
      const status = this.request.error()?.status;
      if (status !== undefined) untracked(() => this.showRefusal(status));
    });
  }

  ask(action: StaffAction): void {
    this.pendingAction.set(action);
  }

  /** ×, Escape, a click outside and «Скасувати» close the question and change nothing. */
  close(open: boolean): void {
    if (!open && !this.request.busy()) this.pendingAction.set(null);
  }

  confirm(): void {
    const action = this.pending();
    if (action === null) return;
    const copy = STAFF_ACTION_TEXT[action];
    const count = this.rows().length;
    this.request.run(
      this.service.change(
        action,
        this.rows().map(row => row.id)
      ),
      {
        texts: { fallback: STAFF_REFUSAL_TEXT.failed },
        done: () => {
          this.pendingAction.set(null);
          this.toast.showSuccess(copy.doneTitle, { detail: copy.done(count) });
          this.done();
        },
      }
    );
  }

  private showRefusal(status: number): void {
    const action = this.pending();
    if (action === null) return;
    const self = this.rows().find(row => row.isSelf);
    const lastAdmin = this.rows().find(
      row => row.role === StaffRole.Admin && row.status === StaffStatus.Active
    );
    const refusal = describeStaffRefusal(action, status, {
      selfChosen: self !== undefined,
      self: self?.label ?? '',
      lastAdmin: lastAdmin?.label ?? '',
    });
    this.toast.showError(refusal.title, { detail: refusal.detail });
    this.pendingAction.set(null);
  }
}
