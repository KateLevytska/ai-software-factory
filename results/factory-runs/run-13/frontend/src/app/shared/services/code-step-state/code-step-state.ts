import { computed, inject, signal } from '@angular/core';
import type { Observable } from 'rxjs';
import { RequestState } from '@core/errors/request-state';
import type { Session } from '@shared/api/generated/api-models';
import { CodeStepAction } from '@shared/models/code-step-action.enum';
import { CODE_STEP_TEXT } from '@shared/models/code-step.constants';
import { describeCodeStepNotice } from '@shared/utils/describe-code-step-notice.util';
import { CodeStepService } from '../code-step-service/code-step-service';

/** The field the API names when it refuses a code (`POST /auth/registrations/confirm`, 422). */
const CODE_FIELD = 'code';

/**
 * What a page that has the code step shows of its two requests (UC-4), as `RequestState` does for one:
 * both run through a `RequestState` bound to the page that created this, busy while they run, and the
 * step says what happened — a refused code at the code, else an alert (FE-ERR-03, FE-ERR-05). Created in
 * the page like `RequestState`; the page keeps the session the check answers in its `done`.
 */
export class CodeStepState {
  private readonly codeStep = inject(CodeStepService);
  private readonly lastAction = signal<CodeStepAction | null>(null);
  private readonly resentTo = signal<string | null>(null);

  readonly confirmation = new RequestState();
  readonly resending = new RequestState();
  /** The server did not accept the code that was sent: the reason is shown at the code. */
  readonly refused = computed(() => CODE_FIELD in this.confirmation.fieldErrors());
  /** What the alert over the step says of the last thing done, or none. */
  readonly notice = computed(() =>
    describeCodeStepNotice({
      lastAction: this.lastAction(),
      confirmationFailed: this.confirmation.message() !== null,
      resendFailed: this.resending.message() !== null,
      resentTo: this.resentTo(),
    })
  );

  /** What the step says of a new code alone: a page that says a failed check elsewhere (an alert over its form) shows only this. */
  readonly resendNotice = computed(() =>
    this.lastAction() === CodeStepAction.Resend ? this.notice() : null
  );

  /**
   * `requestNewCode` asks for a new code of an e-mail: a page whose code is not that of a registration
   * (an invitation, UC-21) gives its own request; without one it is the registration's.
   */
  constructor(requestNewCode?: (email: string) => Observable<void>) {
    this.requestNewCode = requestNewCode ?? (email => this.codeStep.sendNewCode(email));
  }

  private readonly requestNewCode: (email: string) => Observable<void>;

  /** Confirms the e-mail with the code; `done` gets the session of the customer it signs in. */
  confirm(email: string, code: string, done: (session: Session) => void): void {
    this.check(this.codeStep.confirm(email, code), done);
  }

  /** Runs the request that checks the code (a page whose request carries more than the code, or answers more than a session, gives it); `done` gets what it answers. */
  check<Answer>(request: Observable<Answer>, done: (answer: Answer) => void): void {
    this.lastAction.set(CodeStepAction.Confirm);
    this.resentTo.set(null);
    this.confirmation.run(request, { texts: { fallback: CODE_STEP_TEXT.failed }, done });
  }

  /** Asks for a new code, which replaces the earlier one; the notice then names the e-mail. */
  sendNewCode(email: string): void {
    this.lastAction.set(CodeStepAction.Resend);
    this.resentTo.set(null);
    this.resending.run(this.requestNewCode(email), {
      texts: { fallback: CODE_STEP_TEXT.failed },
      done: () => this.resentTo.set(email),
    });
  }
}
