import { Component, computed, inject, input, signal } from '@angular/core';
import { buildReturnQuery } from '@core/auth/build-return-query.util';
import { LandingService } from '@core/auth/landing-service/landing-service';
import { RequestState } from '@core/errors/request-state';
import { AppRoute } from '@core/routing/app-route.enum';
import type { Session } from '@shared/api/generated/api-models';
import { CodeStepState } from '@shared/services/code-step-state/code-step-state';
import { AuthForm } from '@shared/ui/auth-form/auth-form';
import { AuthPage } from '@shared/ui/auth-page/auth-page';
import { EmailCodeForm } from '@shared/ui/email-code-form/email-code-form';
import { Link } from '@shared/ui/link/link';
import { RegisterForm } from './components/register-form/register-form';
import type { RegisterFormModel } from './models/register-form.model';
import { REGISTER_TEXT } from './models/register.constants';
import { RegisterService } from './services/register-service/register-service';
import { describeRegisterRefusals } from './utils/describe-register-refusals.util';

/**
 * The page where a visitor becomes a customer (UC-4, pattern auth-split): sends the registration, then
 * asks for the code the e-mail received and, with the right one, keeps the session the API answers
 * and leads the person to the page they wanted or to their area. Owns the requests and what they say
 * of their failure (FE-SPLIT-01).
 */
@Component({
  selector: 'ht-register-page',
  imports: [AuthForm, AuthPage, EmailCodeForm, Link, RegisterForm],
  templateUrl: './register-page.html',
  host: { class: 'contents' },
})
export class RegisterPage {
  /** The page the visitor wanted (query `returnUrl`, bound by the router). */
  readonly returnUrl = input<string>();

  protected readonly codeState = new CodeStepState();
  private readonly registerService = inject(RegisterService);
  private readonly landing = inject(LandingService);

  protected readonly text = REGISTER_TEXT;
  protected readonly signInLink = ['/', AppRoute.Login];
  protected readonly linkQuery = computed(() => buildReturnQuery(this.returnUrl()));
  protected readonly request = new RequestState();
  /** The e-mail that was registered and waits for its code: while there is one the page shows the code step. */
  protected readonly confirmingEmail = signal<string | null>(null);
  /** The registration of the last request, to know which refused field has changed since. */
  private readonly sent = signal<RegisterFormModel | null>(null);
  protected readonly refusals = computed(() =>
    describeRegisterRefusals(this.request.error(), this.sent())
  );
  protected readonly failure = computed(() =>
    this.request.error() !== null && Object.keys(this.refusals()).length === 0
      ? { title: REGISTER_TEXT.failedTitle, text: REGISTER_TEXT.failedText }
      : null
  );
  protected readonly heading = computed(() =>
    this.confirmingEmail() === null
      ? { title: REGISTER_TEXT.title, lead: REGISTER_TEXT.lead }
      : { title: REGISTER_TEXT.codeTitle, lead: REGISTER_TEXT.codeLead }
  );

  protected register(model: RegisterFormModel): void {
    this.sent.set(model);
    this.request.run(this.registerService.register(model), {
      texts: { fallback: REGISTER_TEXT.failedText },
      done: result => this.confirmingEmail.set(result.email),
    });
  }

  /** What the page does with the session the API answers (the code step of the page calls it). */
  protected readonly enter = (session: Session): void =>
    this.landing.enter(session, this.returnUrl());
}
