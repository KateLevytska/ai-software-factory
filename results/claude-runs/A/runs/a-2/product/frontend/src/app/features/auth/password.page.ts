import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, inject, input, linkedSignal, signal } from '@angular/core';
import { FormField, form, submit } from '@angular/forms/signals';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import type { Session } from '../../core/api/models';
import { fieldErrors, toProblem } from '../../core/api/api-error';
import { SessionStore } from '../../core/auth/session.store';
import { ProductConfigStore } from '../../core/config/product-config';
import { codeRules, emailRules, newPasswordRules, passwordConfirmationRules } from '../../core/validation/rules';
import { FieldError, showsError } from '../../shared/field-error';
import { PasswordInput } from '../../shared/password-input';
import { AuthLayout } from './auth-layout';

interface Reset {
  email: string;
  code: string;
  password: string;
  passwordConfirmation: string;
}

/** Sets a password with a code from a letter: a forgotten password or the invitation of a new staff member. */
@Component({
  selector: 'ht-password-page',
  imports: [AuthLayout, FormField, FieldError, PasswordInput],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ht-auth-layout
      heading="Встановити пароль"
      lead="Новим працівникам і тим, хто забув пароль: отримайте код на e-mail і задайте новий пароль."
    >
      @if (step() === 'email') {
        <form class="space-y-4" novalidate (submit)="requestCode($event)" data-testid="password-email-form">
          <div>
            <input
              id="reset-email"
              class="yc-input"
              type="email"
              autocomplete="email"
              placeholder="E-mail"
              aria-label="E-mail"
              [formField]="form.email"
              [attr.aria-invalid]="invalid(form.email)"
              aria-describedby="reset-email-error"
            />
            <ht-field-error [field]="form.email" errorId="reset-email-error" />
          </div>
          <button type="submit" class="yc-btn w-full">Надіслати код</button>
          <button type="button" class="yc-btn-ghost px-0" (click)="step.set('code')">У мене вже є код</button>
        </form>
      } @else {
        <form class="space-y-4" novalidate (submit)="send($event)" data-testid="password-form">
          <p class="text-muted text-sm">Код надіслано на {{ model().email || 'ваш e-mail' }}.</p>
          @if (!model().email) {
            <div>
              <input
                id="reset-email-2"
                class="yc-input"
                type="email"
                placeholder="E-mail"
                aria-label="E-mail"
                [formField]="form.email"
                aria-describedby="reset-email-2-error"
              />
              <ht-field-error [field]="form.email" errorId="reset-email-2-error" />
            </div>
          }
          <div>
            <input
              id="reset-code"
              class="yc-input"
              inputmode="numeric"
              autocomplete="one-time-code"
              [placeholder]="'Код з листа (' + digits + ' цифр)'"
              aria-label="Код з листа"
              [formField]="form.code"
              [attr.aria-invalid]="invalid(form.code)"
              aria-describedby="reset-code-error"
            />
            <ht-field-error [field]="form.code" errorId="reset-code-error" />
          </div>
          <div>
            <ht-password-input [field]="form.password" inputId="reset-password" placeholder="Новий пароль" autocomplete="new-password" />
            <ht-field-error [field]="form.password" errorId="reset-password-error" />
          </div>
          <div>
            <ht-password-input
              [field]="form.passwordConfirmation"
              inputId="reset-password-confirmation"
              placeholder="Повторіть новий пароль"
              autocomplete="new-password"
            />
            <ht-field-error [field]="form.passwordConfirmation" errorId="reset-password-confirmation-error" />
          </div>
          @if (problem()) {
            <p class="border-danger text-danger border px-3 py-2 text-sm" role="alert">{{ problem() }}</p>
          }
          <button type="submit" class="yc-btn w-full" [disabled]="form().submitting()">Зберегти пароль і увійти</button>
        </form>
      }
    </ht-auth-layout>
  `,
})
export class PasswordPage {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly session = inject(SessionStore);
  private readonly config = inject(ProductConfigStore).config;
  protected readonly digits = this.config.accounts.confirmationCodeDigits;
  readonly email = input<string>('');

  protected readonly step = signal<'email' | 'code'>('email');
  protected readonly model = linkedSignal<Reset>(() => ({ email: this.email() ?? '', code: '', password: '', passwordConfirmation: '' }));
  protected readonly form = form(this.model, (path) => {
    emailRules(path.email);
    codeRules(path.code, this.digits);
    newPasswordRules(path.password, this.config.accounts.password);
    passwordConfirmationRules(path.passwordConfirmation, path.password);
  });
  protected readonly problem = signal('');
  protected readonly invalid = showsError;

  protected async requestCode(event: Event): Promise<void> {
    event.preventDefault();
    this.form.email().markAsTouched();
    if (this.form.email().invalid()) return;
    await firstValueFrom(this.http.post('/api/auth/password/forgot', { email: this.model().email.trim() }));
    this.step.set('code');
  }

  protected async send(event: Event): Promise<void> {
    event.preventDefault();
    this.problem.set('');
    await submit(this.form, async () => {
      try {
        const body = { ...this.model(), email: this.model().email.trim() };
        const user = this.session.start(await firstValueFrom(this.http.post<Session>('/api/auth/password/reset', body)));
        await this.router.navigateByUrl(this.session.homeOf(user));
        return undefined;
      } catch (error) {
        const problem = toProblem(error);
        const errors = fieldErrors(problem, {
          email: this.form.email,
          code: this.form.code,
          password: this.form.password,
          passwordConfirmation: this.form.passwordConfirmation,
        });
        if (!errors.length) this.problem.set(problem.message);
        return errors;
      }
    });
  }
}
