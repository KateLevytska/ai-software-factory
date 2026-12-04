import { Directive, computed, input, output, signal } from '@angular/core';
import { form } from '@angular/forms/signals';
import type { AlertNotice } from '@shared/models/alert-notice.model';
import { CODE_STEP_TEXT } from '@shared/models/code-step.constants';
import { submitValidForm } from '@shared/utils/submit-valid-form.util';
import { AccountErrorKind } from '@shared/validators/account-error-kind.enum';
import { validateCode } from '@shared/validators/code.validator';
import { findServerRefusal } from '@shared/validators/find-server-refusal.util';
import { validateServerRefusal } from '@shared/validators/validate-server-refusal.validator';

/**
 * What every form of the code step of an e-mail shares (UC-4, UC-12): the code of the e-mail, its
 * check before it is sent, a code the server refused marked at the code until it changes or a new
 * one is asked for, and the person's two acts — send the code, ask for a new one. It leaves the
 * requests to the page (FE-SPLIT-01); a form extends it and adds only where its action stands (in
 * the code step itself, or in a dialog's footer).
 */
@Directive()
export abstract class BaseCodeForm {
  /** The e-mail the code went to: the hint names it. */
  readonly email = input.required<string>();
  /** The code is being checked: the action is busy and sends nothing twice. */
  readonly pending = input(false);
  /** A new code is being sent. */
  readonly resending = input(false);
  /** The server did not accept the code that was sent last. */
  readonly refused = input(false);
  /** The alert over the step: a new code sent or a request failed; none while there is nothing to say. */
  readonly notice = input<AlertNotice | null>(null);
  readonly submitted = output<string>();
  readonly resendRequested = output<void>();

  protected readonly hint = computed(() => CODE_STEP_TEXT.hint(this.email()));
  protected readonly model = signal({ code: '' });
  /** The code of the last request, to know whether a refused code has changed since. */
  private readonly sent = signal<string | null>(null);
  private readonly refusal = computed(() =>
    findServerRefusal(
      this.sent() ?? undefined,
      this.refused() ? AccountErrorKind.CodeRefused : undefined
    )
  );
  protected readonly codeForm = form(this.model, path => {
    validateCode(path.code);
    validateServerRefusal(path.code, this.refusal);
  });

  /** `submit` marks the code touched, so an incomplete code shows its error; only a full code goes out. */
  protected async onSubmit(): Promise<void> {
    await submitValidForm(this.codeForm, () => {
      this.sent.set(this.model().code);
      this.submitted.emit(this.model().code);
    });
  }

  /** A new code replaces the earlier one: the refusal of the earlier one no longer applies. */
  protected onResend(): void {
    this.sent.set(null);
    this.resendRequested.emit();
  }
}
