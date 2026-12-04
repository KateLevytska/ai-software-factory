import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, inject, input, linkedSignal, signal } from '@angular/core';
import { FormField, form, submit } from '@angular/forms/signals';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import type { Session } from '../../core/api/models';
import { toProblem } from '../../core/api/api-error';
import { safeReturnUrl } from '../../core/auth/return-url';
import { SessionStore } from '../../core/auth/session.store';
import { ProductConfigStore } from '../../core/config/product-config';
import { codeRules, emailRules } from '../../core/validation/rules';
import { FieldError, showsError } from '../../shared/field-error';
import { AuthLayout } from './auth-layout';

/** A person proves the e-mail is theirs with the code from the letter. */
@Component({
  selector: 'ht-confirm-email-page',
  imports: [AuthLayout, FormField, FieldError],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ht-auth-layout heading="Підтвердіть e-mail" [lead]="'Ми надіслали код з ' + digits + ' цифр на вашу пошту. Введіть його тут.'">
      <form class="space-y-4" novalidate (submit)="send($event)" data-testid="confirm-form">
        <div>
          <input
            id="confirm-email"
            class="yc-input"
            type="email"
            autocomplete="email"
            placeholder="E-mail"
            aria-label="E-mail"
            [formField]="form.email"
            [attr.aria-invalid]="invalid(form.email)"
            aria-describedby="confirm-email-error"
          />
          <ht-field-error [field]="form.email" errorId="confirm-email-error" />
        </div>
        <div>
          <input
            id="confirm-code"
            class="yc-input text-center text-lg tracking-[0.5em]"
            inputmode="numeric"
            autocomplete="one-time-code"
            [placeholder]="'Код з листа (' + digits + ' цифр)'"
            aria-label="Код з листа"
            [formField]="form.code"
            [attr.aria-invalid]="invalid(form.code)"
            aria-describedby="confirm-code-error"
          />
          <ht-field-error [field]="form.code" errorId="confirm-code-error" />
        </div>
        @if (notice()) {
          <p class="border-line bg-mist border px-3 py-2 text-sm" role="status">{{ notice() }}</p>
        }
        <button type="submit" class="yc-btn w-full" [disabled]="form().submitting()">Підтвердити</button>
      </form>
      <button type="button" class="yc-btn-ghost mt-4 px-0" (click)="resend()">Надіслати код ще раз</button>
    </ht-auth-layout>
  `,
})
export class ConfirmEmailPage {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly session = inject(SessionStore);
  protected readonly digits = inject(ProductConfigStore).config.accounts.confirmationCodeDigits;
  readonly email = input<string>('');
  readonly returnUrl = input<string>();

  protected readonly model = linkedSignal(() => ({ email: this.email() ?? '', code: '' }));
  protected readonly form = form(this.model, (path) => {
    emailRules(path.email);
    codeRules(path.code, this.digits);
  });
  protected readonly notice = signal('');
  protected readonly invalid = showsError;

  protected async send(event: Event): Promise<void> {
    event.preventDefault();
    await submit(this.form, async () => {
      try {
        const session = await firstValueFrom(
          this.http.post<Session>('/api/auth/confirm-email', { email: this.model().email.trim(), code: this.model().code }),
        );
        const user = this.session.start(session);
        await this.router.navigateByUrl(safeReturnUrl(this.returnUrl(), user.role) ?? this.session.homeOf(user));
        return undefined;
      } catch (error) {
        const problem = toProblem(error);
        return { kind: 'server', message: problem.fields['code'] ?? problem.message, fieldTree: this.form.code };
      }
    });
  }

  protected async resend(): Promise<void> {
    this.form.email().markAsTouched();
    if (this.form.email().invalid()) return;
    await firstValueFrom(this.http.post('/api/auth/resend-code', { email: this.model().email.trim() }));
    this.notice.set('Якщо цей e-mail чекає підтвердження, ми надіслали на нього новий код.');
  }
}
