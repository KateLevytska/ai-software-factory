import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, inject, input, signal } from '@angular/core';
import { FormField, form, submit } from '@angular/forms/signals';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { fieldErrors, toProblem } from '../../core/api/api-error';
import { ProductConfigStore } from '../../core/config/product-config';
import { emailRules, nameRules, newPasswordRules, passwordConfirmationRules } from '../../core/validation/rules';
import { FieldError, showsError } from '../../shared/field-error';
import { PasswordInput } from '../../shared/password-input';
import { AuthLayout } from './auth-layout';

interface Registration {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  passwordConfirmation: string;
}

/** A customer registers; the e-mail is then confirmed with a code. */
@Component({
  selector: 'ht-register-page',
  imports: [AuthLayout, FormField, FieldError, PasswordInput, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ht-auth-layout heading="Реєстрація" lead="Створіть обліковий запис, щоб бронювати номери та бачити свої бронювання.">
      <form class="space-y-4" novalidate (submit)="send($event)" data-testid="register-form">
        <div class="grid gap-4 sm:grid-cols-2">
          <div>
            <input
              id="reg-first"
              class="yc-input"
              autocomplete="given-name"
              placeholder="Імʼя"
              aria-label="Імʼя"
              [formField]="form.firstName"
              [attr.aria-invalid]="invalid(form.firstName)"
              aria-describedby="reg-first-error"
            />
            <ht-field-error [field]="form.firstName" errorId="reg-first-error" />
          </div>
          <div>
            <input
              id="reg-last"
              class="yc-input"
              autocomplete="family-name"
              placeholder="Прізвище"
              aria-label="Прізвище"
              [formField]="form.lastName"
              [attr.aria-invalid]="invalid(form.lastName)"
              aria-describedby="reg-last-error"
            />
            <ht-field-error [field]="form.lastName" errorId="reg-last-error" />
          </div>
        </div>
        <div>
          <input
            id="reg-email"
            class="yc-input"
            type="email"
            autocomplete="email"
            placeholder="E-mail"
            aria-label="E-mail"
            [formField]="form.email"
            [attr.aria-invalid]="invalid(form.email)"
            aria-describedby="reg-email-error"
          />
          <ht-field-error [field]="form.email" errorId="reg-email-error" />
        </div>
        <div>
          <ht-password-input [field]="form.password" inputId="reg-password" autocomplete="new-password" />
          <ht-field-error [field]="form.password" errorId="reg-password-error" />
          <p class="text-muted mt-1 text-xs">Від {{ limits.minLength }} символів, щонайменше одна літера та одна цифра.</p>
        </div>
        <div>
          <ht-password-input
            [field]="form.passwordConfirmation"
            inputId="reg-password-confirmation"
            placeholder="Повторіть пароль"
            autocomplete="new-password"
          />
          <ht-field-error [field]="form.passwordConfirmation" errorId="reg-password-confirmation-error" />
        </div>
        @if (problem()) {
          <p class="border-danger text-danger border px-3 py-2 text-sm" role="alert">{{ problem() }}</p>
        }
        <button type="submit" class="yc-btn w-full" [disabled]="form().submitting()">
          {{ form().submitting() ? 'Створюємо…' : 'Зареєструватися' }}
        </button>
      </form>
      <p class="mt-6 text-sm">
        Вже є обліковий запис? <a routerLink="/login" [queryParams]="{ returnUrl: returnUrl() }" class="yc-link">Увійдіть</a>
      </p>
    </ht-auth-layout>
  `,
})
export class RegisterPage {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  readonly returnUrl = input<string>();
  protected readonly limits = inject(ProductConfigStore).config.accounts.password;
  private readonly nameMax = inject(ProductConfigStore).config.fields.nameMax;

  protected readonly model = signal<Registration>({ firstName: '', lastName: '', email: '', password: '', passwordConfirmation: '' });
  protected readonly form = form(this.model, (path) => {
    nameRules(path.firstName, 'імʼя', this.nameMax);
    nameRules(path.lastName, 'прізвище', this.nameMax);
    emailRules(path.email);
    newPasswordRules(path.password, this.limits);
    passwordConfirmationRules(path.passwordConfirmation, path.password);
  });
  protected readonly problem = signal('');
  protected readonly invalid = showsError;

  protected async send(event: Event): Promise<void> {
    event.preventDefault();
    this.problem.set('');
    await submit(this.form, async () => {
      const value = this.model();
      const body = { ...value, firstName: value.firstName.trim(), lastName: value.lastName.trim(), email: value.email.trim() };
      try {
        await firstValueFrom(this.http.post('/api/auth/register', body));
        await this.router.navigate(['/confirm-email'], { queryParams: { email: body.email, returnUrl: this.returnUrl() } });
        return undefined;
      } catch (error) {
        const problem = toProblem(error);
        const errors = fieldErrors(problem, {
          firstName: this.form.firstName,
          lastName: this.form.lastName,
          email: this.form.email,
          password: this.form.password,
          passwordConfirmation: this.form.passwordConfirmation,
        });
        if (!errors.length) this.problem.set(problem.message);
        return errors;
      }
    });
  }
}
