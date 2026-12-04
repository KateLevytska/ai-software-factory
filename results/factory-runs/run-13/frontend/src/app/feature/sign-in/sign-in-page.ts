import { HttpStatusCode } from '@angular/common/http';
import { Component, computed, inject, input, signal } from '@angular/core';
import { buildReturnQuery } from '@core/auth/build-return-query.util';
import type { Session } from '@shared/api/generated/api-models';
import { LandingService } from '@core/auth/landing-service/landing-service';
import { RequestState } from '@core/errors/request-state';
import { AppRoute } from '@core/routing/app-route.enum';
import { AlertVariant } from '@shared/models/alert-variant.enum';
import type { AlertNotice } from '@shared/models/alert-notice.model';
import { CodeStepState } from '@shared/services/code-step-state/code-step-state';
import { AuthForm } from '@shared/ui/auth-form/auth-form';
import { AuthPage } from '@shared/ui/auth-page/auth-page';
import { EmailCodeForm } from '@shared/ui/email-code-form/email-code-form';
import { Link } from '@shared/ui/link/link';
import { SignInForm } from './components/sign-in-form/sign-in-form';
import { SIGN_IN_TEXT } from './models/sign-in.constants';
import type { SignInFormModel } from './models/sign-in-form.model';
import { SignInService } from './services/sign-in-service/sign-in-service';
import { describeSignInFailure } from './utils/describe-sign-in-failure.util';

/**
 * The one page where every role signs in (UC-5, pattern auth-split): sends the e-mail and the password,
 * keeps the session the API answers and leads the person to the page they wanted or to the area of
 * their role. Right credentials of an e-mail that is not confirmed yet (403) open the code step of the
 * registration instead (UC-4): the right code confirms the e-mail and signs in. Owns the requests and
 * what they say of their failure (FE-SPLIT-01).
 */
@Component({
  selector: 'ht-sign-in-page',
  imports: [AuthForm, AuthPage, EmailCodeForm, Link, SignInForm],
  templateUrl: './sign-in-page.html',
  host: { class: 'contents' },
})
export class SignInPage {
  /** The page the visitor wanted (query `returnUrl`, bound by the router). */
  readonly returnUrl = input<string>();

  protected readonly codeState = new CodeStepState();
  private readonly signInService = inject(SignInService);
  private readonly landing = inject(LandingService);

  protected readonly text = SIGN_IN_TEXT;
  protected readonly signInLink = ['/', AppRoute.Login];
  protected readonly registerLink = ['/', AppRoute.Register];
  protected readonly invitationLink = ['/', AppRoute.Invitation];
  protected readonly linkQuery = computed(() => buildReturnQuery(this.returnUrl()));
  protected readonly request = new RequestState();
  protected readonly failure = computed(() => describeSignInFailure(this.request.error()));
  /** The e-mail of the last sign-in: the one the code step confirms. */
  private readonly enteredEmail = signal('');
  private readonly backToSignIn = signal(false);
  /** The e-mail whose right password met an unconfirmed address (403): while there is one the page shows the code step. */
  protected readonly unconfirmedEmail = computed(() =>
    !this.backToSignIn() && this.request.error()?.status === HttpStatusCode.Forbidden
      ? this.enteredEmail()
      : null
  );
  protected readonly heading = computed(() =>
    this.unconfirmedEmail() === null
      ? { eyebrow: SIGN_IN_TEXT.eyebrow, title: SIGN_IN_TEXT.title, lead: SIGN_IN_TEXT.lead }
      : {
          eyebrow: SIGN_IN_TEXT.eyebrow,
          title: SIGN_IN_TEXT.codeTitle,
          lead: SIGN_IN_TEXT.codeLead,
        }
  );
  /** What the alert over the code step says: the last thing done, else that the e-mail waits for its code. */
  protected readonly codeNotice = computed<AlertNotice>(
    () =>
      this.codeState.notice() ?? {
        variant: AlertVariant.Info,
        title: SIGN_IN_TEXT.unconfirmedTitle,
        text: SIGN_IN_TEXT.unconfirmedText,
      }
  );

  protected signIn(credentials: SignInFormModel): void {
    this.enteredEmail.set(credentials.email);
    this.backToSignIn.set(false);
    this.request.run(this.signInService.signIn(credentials), {
      texts: { fallback: SIGN_IN_TEXT.failedText },
      done: this.enter,
    });
  }

  /** What the page does with the session the API answers: from the sign-in and from the code step. */
  protected readonly enter = (session: Session): void =>
    this.landing.enter(session, this.returnUrl());

  /** «Назад до входу»: the empty sign-in form again (the design's `#empty`). */
  protected showSignIn(): void {
    this.backToSignIn.set(true);
  }
}
