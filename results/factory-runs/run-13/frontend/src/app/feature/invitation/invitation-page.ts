import { Component, computed, inject, signal } from '@angular/core';
import { LandingService } from '@core/auth/landing-service/landing-service';
import { AppRoute } from '@core/routing/app-route.enum';
import type { Session } from '@shared/api/generated/api-models';
import { CodeStepState } from '@shared/services/code-step-state/code-step-state';
import { AlertVariant } from '@shared/models/alert-variant.enum';
import { describeFieldRefusals } from '@shared/validators/describe-field-refusals.util';
import { AuthForm } from '@shared/ui/auth-form/auth-form';
import { AuthPage } from '@shared/ui/auth-page/auth-page';
import { Link } from '@shared/ui/link/link';
import { InvitationForm } from './components/invitation-form/invitation-form';
import { INVITATION_TEXT } from './models/invitation.constants';
import { INVITATION_REFUSAL_KIND, type InvitationFormModel } from './models/invitation-form.model';
import { InvitationService } from './services/invitation-service/invitation-service';

/**
 * The page where an invited receptionist or admin takes the invitation (UC-21, pattern auth-split):
 * the e-mail and the code of the letter, the names and the password go in one request; the API
 * answers the session of the account, which is ACTIVE from now on, and the person lands in the area
 * of their role. Owns the requests and what they say of their failure (FE-SPLIT-01).
 */
@Component({
  selector: 'ht-invitation-page',
  imports: [AuthForm, AuthPage, InvitationForm, Link],
  templateUrl: './invitation-page.html',
  host: { class: 'contents' },
})
export class InvitationPage {
  private readonly invitation = inject(InvitationService);
  private readonly landing = inject(LandingService);

  protected readonly text = INVITATION_TEXT;
  protected readonly signInLink = ['/', AppRoute.Login];
  protected readonly codeState = new CodeStepState(email => this.invitation.sendNewCode(email));
  /** The invitation of the last request, to know which refused field has changed since. */
  private readonly sent = signal<InvitationFormModel | null>(null);
  protected readonly refusals = computed(() =>
    describeFieldRefusals(this.codeState.confirmation.error(), this.sent(), INVITATION_REFUSAL_KIND)
  );
  /** A failure that names no field and is not a refused code: said in an alert over the form. */
  protected readonly failure = computed(() =>
    this.codeState.confirmation.error() !== null &&
    !this.codeState.refused() &&
    Object.keys(this.refusals()).length === 0
      ? {
          variant: AlertVariant.Default,
          title: INVITATION_TEXT.failedTitle,
          text: INVITATION_TEXT.failedText,
        }
      : null
  );

  protected accept(model: InvitationFormModel): void {
    this.sent.set(model);
    this.codeState.check(this.invitation.accept(model), this.enter);
  }

  /** What the page does with the session the API answers: keep it and lead the person to their area. */
  private readonly enter = (session: Session): void => this.landing.enter(session, undefined);
}
