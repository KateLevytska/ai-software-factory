import { HttpStatusCode } from '@angular/common/http';
import { computed, effect, inject, signal, untracked } from '@angular/core';
import type { AppError } from '@core/errors/app-error.model';
import { RequestState } from '@core/errors/request-state';
import { ToastService } from '@shared/services/toast-service/toast-service';
import { ANSWER_DONE, ANSWER_FAILURE_TEXTS, ANSWER_TEXT } from '../../models/answer.constants';
import type {
  AnswerAction,
  AnswerQuestion,
  DeskActionRequest,
  DeskCardViewModel,
  DeskListViewModel,
} from '../../models/desk.model';
import { isAnswerAction } from '../../utils/is-answer-action.util';
import { replaceDeskCard } from '../../utils/replace-desk-card.util';
import { DeskService } from '../desk-service/desk-service';

/** What the page lends the answers: the list as it is read now, a way to replace it and to read it again. */
export interface AnswerTarget {
  readonly list: () => DeskListViewModel | undefined;
  readonly replace: (list: DeskListViewModel) => void;
  readonly reload: () => void;
}

/**
 * The page's answers to bookings (UC-16): the question that is open, the request it sends, and what
 * the person sees of the result (FE-ERR-03, FE-ERR-05). A done answer puts the booking's new state on
 * its card at once and says so in a toast; a booking someone else answered meanwhile (409) says so and
 * reads the list again; a reason the server refused stays at its field; any other failure is a toast.
 * Created in the page, which binds its request to the page's life.
 */
export class AnswerState {
  private readonly desk = inject(DeskService);
  private readonly toast = inject(ToastService);
  private readonly request = new RequestState();
  private sentReason: string | null = null;

  /** The answer asked about; none: no question is open. */
  private readonly questionState = signal<AnswerQuestion | null>(null);
  readonly question = this.questionState.asReadonly();
  /** The reason of a rejection the server refused: its error stays at the field until the reason changes. */
  private readonly refusedState = signal<string | null>(null);
  readonly refusedReason = this.refusedState.asReadonly();
  readonly busy = this.request.busy;
  /** The open question with the booking it is about, as the list shows it now. */
  readonly asking = computed(() => {
    const asked = this.questionState();
    const card = asked ? this.target.list()?.items.find(item => item.id === asked.bookingId) : null;
    return asked && card ? { action: asked.action, card } : null;
  });

  constructor(private readonly target: AnswerTarget) {
    effect(() => {
      const error = this.request.error();
      if (error !== null) untracked(() => this.fail(error));
    });
  }

  /** A card's action chosen: an answer or a cancellation opens its question; a change has its own page. */
  ask(request: DeskActionRequest): void {
    if (!isAnswerAction(request.action)) return;
    this.refusedState.set(null);
    this.questionState.set({ bookingId: request.bookingId, action: request.action });
  }

  /** The second button, ×, Escape or a click outside: nothing is sent. */
  close(): void {
    this.questionState.set(null);
  }

  /** The question's action pressed: sends the answer (a rejection with its reason). */
  send(reason: string | null): void {
    const asked = this.questionState();
    if (asked === null) return;
    this.sentReason = reason;
    this.refusedState.set(null);
    this.request.run(this.desk.answer(asked.bookingId, asked.action, reason), {
      texts: ANSWER_FAILURE_TEXTS,
      done: card => this.finish(asked.action, card),
    });
  }

  private finish(action: AnswerAction, card: DeskCardViewModel): void {
    const list = this.target.list();
    if (list) this.target.replace(replaceDeskCard(list, card));
    this.questionState.set(null);
    this.toast.showSuccess(ANSWER_DONE[action].title, {
      detail: ANSWER_DONE[action].detail(card),
    });
  }

  private fail(error: AppError): void {
    if (error.fieldErrors['reason'] !== undefined) {
      this.refusedState.set(this.sentReason);
      return;
    }
    const changed = error.status === HttpStatusCode.Conflict;
    this.toast.showError(changed ? ANSWER_TEXT.changedTitle : ANSWER_TEXT.failedTitle, {
      detail: this.request.message() ?? ANSWER_TEXT.failed,
    });
    this.questionState.set(null);
    if (changed || error.status === HttpStatusCode.NotFound) this.target.reload();
  }
}
