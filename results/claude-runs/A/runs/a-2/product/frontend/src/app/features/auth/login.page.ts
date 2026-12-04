import { ChangeDetectionStrategy, Component, inject, input, signal } from '@angular/core';
import { FormField, form, required, submit } from '@angular/forms/signals';
import { Router, RouterLink } from '@angular/router';
import { toProblem } from '../../core/api/api-error';
import { safeReturnUrl } from '../../core/auth/return-url';
import { SessionStore } from '../../core/auth/session.store';
import { emailRules } from '../../core/validation/rules';
import { FieldError, showsError } from '../../shared/field-error';
import { PasswordInput } from '../../shared/password-input';
import { AuthLayout } from './auth-layout';

/** One sign-in page for every role: the server tells the role, the app opens its area. */
@Component({
  selector: 'ht-login-page',
  imports: [AuthLayout, FormField, FieldError, PasswordInput, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ht-auth-layout heading="Вхід" lead="Для гостей, рецепції та адміністраторів — одна сторінка входу.">
      <form class="space-y-4" novalidate (submit)="send($event)" data-testid="login-form">
        <div>
          <input
            id="login-email"
            class="yc-input"
            type="email"
            autocomplete="email"
            placeholder="E-mail"
            aria-label="E-mail"
            [formField]="form.email"
            [attr.aria-invalid]="invalid(form.email)"
            aria-describedby="login-email-error"
          />
          <ht-field-error [field]="form.email" errorId="login-email-error" />
        </div>
        <div>
          <ht-password-input [field]="form.password" inputId="login-password" />
          <ht-field-error [field]="form.password" errorId="login-password-error" />
        </div>
        @if (problem()) {
          <p class="border-danger text-danger border px-3 py-2 text-sm" role="alert" data-testid="login-error">{{ problem() }}</p>
        }
        <button type="submit" class="yc-btn w-full" [disabled]="form().submitting()">
          {{ form().submitting() ? 'Входимо…' : 'Увійти' }}
        </button>
      </form>
      <div class="mt-6 flex flex-wrap justify-between gap-2 text-sm">
        <a routerLink="/password" [queryParams]="{ email: model().email || null }" class="yc-link">Забули пароль?</a>
        <span
          >Немає облікового запису?
          <a routerLink="/register" [queryParams]="{ returnUrl: returnUrl() }" class="yc-link">Зареєструйтеся</a></span
        >
      </div>
    </ht-auth-layout>
  `,
})
export class LoginPage {
  private readonly session = inject(SessionStore);
  private readonly router = inject(Router);
  /** Where to come back after signing in (e.g. the hotel and dates of a booking). */
  readonly returnUrl = input<string>();

  protected readonly model = signal({ email: '', password: '' });
  protected readonly form = form(this.model, (path) => {
    emailRules(path.email);
    required(path.password, { message: 'Введіть пароль' });
  });
  protected readonly problem = signal('');
  protected readonly invalid = showsError;

  protected async send(event: Event): Promise<void> {
    event.preventDefault();
    this.problem.set('');
    await submit(this.form, async () => {
      const { email, password } = this.model();
      try {
        const user = await this.session.login(email.trim(), password);
        await this.router.navigateByUrl(safeReturnUrl(this.returnUrl(), user.role) ?? this.session.homeOf(user));
        return undefined;
      } catch (error) {
        const problem = toProblem(error);
        if (problem.code === 'EMAIL_NOT_CONFIRMED') {
          await this.router.navigate(['/confirm-email'], { queryParams: { email: email.trim(), returnUrl: this.returnUrl() } });
          return undefined;
        }
        if (problem.fields['email']) return { kind: 'server', message: problem.fields['email'], fieldTree: this.form.email };
        this.problem.set(problem.message);
        return undefined;
      }
    });
  }
}
