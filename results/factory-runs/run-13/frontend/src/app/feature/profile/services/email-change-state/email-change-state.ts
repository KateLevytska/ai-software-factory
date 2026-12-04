import { Injector, computed, inject, runInInjectionContext, signal } from '@angular/core';
import { RequestState } from '@core/errors/request-state';
import type { ProfileViewModel } from '@shared/models/profile.model';
import { ProfileService } from '@shared/services/profile-service/profile-service';
import { CodeStepState } from '@shared/services/code-step-state/code-step-state';
import { ToastService } from '@shared/services/toast-service/toast-service';
import type { EmailChangeFormModel } from '../../models/email-change-form.model';
import { EmailChangeStep } from '../../models/email-change-step.enum';
import { PROFILE_TEXT } from '../../models/profile.constants';
import { describeEmailRefusal } from '../../utils/describe-email-refusal.util';

/**
 * The change of the person's e-mail (UC-12, DEF-ACC-09) as the profile page shows it: the step it is
 * at, the new e-mail, and the requests of both steps with what they say of their failure (FE-ERR-03,
 * FE-ERR-05). Created in the page like `RequestState`, which binds its requests to the page's life
 * (FE-SPLIT-01). Nothing changes until the right code is given: every attempt starts with fresh
 * requests, so closing forgets the attempt — what it said and an answer that arrives after it.
 */
export class EmailChangeState {
  private readonly profiles = inject(ProfileService);
  private readonly toast = inject(ToastService);
  private readonly injector = inject(Injector);

  private readonly stepState = signal(EmailChangeStep.Closed);
  private readonly newEmailState = signal('');
  private readonly sentEmail = signal<string | null>(null);
  private readonly requestState = signal(new RequestState());
  private readonly codeStepState = signal(this.buildCodeStep());
  readonly step = this.stepState.asReadonly();
  /** The e-mail the code went to; the code step names it. */
  readonly newEmail = this.newEmailState.asReadonly();
  /** The request that sends the code to the new e-mail, of the attempt that is open. */
  readonly request = this.requestState.asReadonly();
  /** The code step's requests, its refused code and its notice, of the attempt that is open; a new code goes to the e-mail entered. */
  readonly codeStep = this.codeStepState.asReadonly();
  readonly emailRefusal = computed(() =>
    describeEmailRefusal(this.request().error(), this.sentEmail())
  );

  open(): void {
    this.startAttempt(EmailChangeStep.Email);
  }

  close(): void {
    this.startAttempt(EmailChangeStep.Closed);
  }

  /** Sends the code to the new e-mail and, once it is sent, asks for it; an answer after the dialog was closed is dropped. */
  sendCode(change: EmailChangeFormModel): void {
    const request = this.request();
    this.sentEmail.set(change.email);
    request.run(this.profiles.sendEmailChangeCode(change.email), {
      texts: { fallback: PROFILE_TEXT.emailChangeFailed },
      done: () => {
        if (this.request() !== request) return;
        this.newEmailState.set(change.email);
        this.stepState.set(EmailChangeStep.Code);
      },
    });
  }

  /** Changes the e-mail with the code; `changed` gets the profile the API answers, with the new e-mail. */
  confirm(code: string, changed: (profile: ProfileViewModel) => void): void {
    const email = this.newEmail();
    this.codeStep().check(this.profiles.confirmEmailChange(code), profile => {
      this.close();
      this.toast.showSuccess(PROFILE_TEXT.emailChanged, {
        detail: PROFILE_TEXT.emailChangedDetail(email),
      });
      changed(profile);
    });
  }

  /** Asks for a new code, which replaces the earlier one. */
  sendNewCode(): void {
    this.codeStep().sendNewCode(this.newEmail());
  }

  /** Forgets the earlier attempt: its e-mail, its requests and what they said. */
  private startAttempt(step: EmailChangeStep): void {
    this.stepState.set(step);
    this.sentEmail.set(null);
    this.newEmailState.set('');
    this.requestState.set(runInInjectionContext(this.injector, () => new RequestState()));
    this.codeStepState.set(this.buildCodeStep());
  }

  private buildCodeStep(): CodeStepState {
    return runInInjectionContext(
      this.injector,
      () => new CodeStepState(email => this.profiles.sendEmailChangeCode(email))
    );
  }
}
