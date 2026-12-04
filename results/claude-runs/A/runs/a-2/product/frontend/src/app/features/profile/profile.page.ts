import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { FormField, form, required, submit } from '@angular/forms/signals';
import { RouterLink } from '@angular/router';
import { MessageService } from 'primeng/api';
import { fieldErrors, toProblem } from '../../core/api/api-error';
import { apiFile } from '../../core/api/api.interceptor';
import { ProfileApi } from '../../core/api/profile.api';
import { SessionStore } from '../../core/auth/session.store';
import { ProductConfigStore } from '../../core/config/product-config';
import { ROLE_LABELS } from '../../core/format/format';
import { codeRules, emailRules, nameRules, newPasswordRules, passwordConfirmationRules, phoneRules } from '../../core/validation/rules';
import { FieldError, showsError } from '../../shared/field-error';
import { PasswordInput } from '../../shared/password-input';
import { CustomerBookings } from './customer-bookings';

/** The profile of every signed-in person; a customer also sees their bookings here. */
@Component({
  selector: 'ht-profile-page',
  imports: [FormField, FieldError, PasswordInput, CustomerBookings, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (session.user(); as user) {
      <section class="relative isolate overflow-hidden">
        <img src="/brand/profile-background.webp" alt="" class="absolute inset-0 -z-10 h-full w-full object-cover" />
        <div class="bg-ink/55 absolute inset-0 -z-10"></div>
        <div class="yc-container text-paper flex flex-wrap items-center gap-6 py-10">
          <div class="relative">
            @if (photo(); as src) {
              <img [src]="src" alt="Ваше фото" class="border-paper h-24 w-24 border-2 object-cover" />
            } @else {
              <span class="border-paper bg-ink flex h-24 w-24 items-center justify-center border-2 text-3xl font-bold">{{
                initials()
              }}</span>
            }
          </div>
          <div>
            <h1 class="text-3xl" data-testid="profile-name">{{ user.firstName }} {{ user.lastName }}</h1>
            <p class="mt-1">
              <span class="yc-blur border-paper/60 border px-2 py-0.5 text-xs font-semibold" data-testid="profile-role">{{
                roleLabel()
              }}</span>
            </p>
            <p class="mt-2 text-sm text-neutral-200">{{ user.email }}</p>
          </div>
          <div class="ml-auto flex flex-wrap gap-2">
            <label class="yc-btn-outline yc-btn-sm cursor-pointer">
              {{ photo() ? 'Змінити фото' : 'Додати фото' }}
              <input
                type="file"
                class="sr-only"
                accept="image/jpeg,image/png,image/webp"
                (change)="uploadPhoto($event)"
                data-testid="photo-input"
              />
            </label>
            @if (photo()) {
              <button type="button" class="yc-btn-ghost yc-btn-sm text-paper" (click)="deletePhoto()">Видалити фото</button>
            }
          </div>
        </div>
      </section>

      @if (user.role === 'customer') {
        <div class="border-line border-b">
          <nav class="yc-container flex gap-1" aria-label="Розділи профілю">
            <a
              routerLink="/profile"
              class="-mb-px border-b-2 px-4 py-3 text-sm font-semibold"
              [class]="tab() === 'profile' ? 'border-ink' : 'text-muted border-transparent'"
              >Особисті дані</a
            >
            <a
              routerLink="/profile/bookings"
              class="-mb-px border-b-2 px-4 py-3 text-sm font-semibold"
              [class]="tab() === 'bookings' ? 'border-ink' : 'text-muted border-transparent'"
              >Мої бронювання</a
            >
          </nav>
        </div>
      }

      <div class="yc-container py-10">
        @if (tab() === 'bookings' && user.role === 'customer') {
          <h2 class="sr-only">Мої бронювання</h2>
          <ht-customer-bookings />
        } @else {
          <div class="grid gap-10 lg:grid-cols-2">
            <section aria-labelledby="personal-heading">
              <h2 id="personal-heading" class="text-xl">Особисті дані</h2>
              <form class="mt-4 space-y-3" novalidate (submit)="saveProfile($event)" data-testid="profile-form">
                <div class="grid gap-3 sm:grid-cols-2">
                  <div>
                    <input
                      id="p-first"
                      class="yc-input"
                      placeholder="Імʼя"
                      aria-label="Імʼя"
                      [formField]="profileForm.firstName"
                      aria-describedby="p-first-error"
                    />
                    <ht-field-error [field]="profileForm.firstName" errorId="p-first-error" />
                  </div>
                  <div>
                    <input
                      id="p-last"
                      class="yc-input"
                      placeholder="Прізвище"
                      aria-label="Прізвище"
                      [formField]="profileForm.lastName"
                      aria-describedby="p-last-error"
                    />
                    <ht-field-error [field]="profileForm.lastName" errorId="p-last-error" />
                  </div>
                </div>
                <div>
                  <input
                    id="p-phone"
                    class="yc-input"
                    type="tel"
                    autocomplete="tel"
                    placeholder="Телефон"
                    aria-label="Телефон"
                    [formField]="profileForm.phone"
                    aria-describedby="p-phone-error"
                  />
                  <ht-field-error [field]="profileForm.phone" errorId="p-phone-error" />
                </div>
                <button type="submit" class="yc-btn" [disabled]="profileForm().submitting()">Зберегти</button>
              </form>
            </section>

            <section aria-labelledby="email-heading">
              <h2 id="email-heading" class="text-xl">E-mail</h2>
              <p class="text-muted mt-1 text-sm">Зараз: {{ user.email }}. Нову адресу підтвердіть кодом з листа.</p>
              @if (pendingEmail()) {
                <form class="mt-4 space-y-3" novalidate (submit)="confirmEmail($event)" data-testid="email-code-form">
                  <p class="text-sm">
                    Ми надіслали код на <span class="font-semibold">{{ pendingEmail() }}</span>.
                  </p>
                  <div>
                    <input
                      id="p-code"
                      class="yc-input"
                      inputmode="numeric"
                      autocomplete="one-time-code"
                      [placeholder]="'Код з листа (' + digits + ' цифр)'"
                      aria-label="Код з листа"
                      [formField]="codeForm.code"
                      aria-describedby="p-code-error"
                    />
                    <ht-field-error [field]="codeForm.code" errorId="p-code-error" />
                  </div>
                  <div class="flex gap-2">
                    <button type="submit" class="yc-btn">Підтвердити</button>
                    <button type="button" class="yc-btn-ghost" (click)="pendingEmail.set(null)">Скасувати</button>
                  </div>
                </form>
              } @else {
                <form class="mt-4 space-y-3" novalidate (submit)="requestEmail($event)" data-testid="email-form">
                  <div>
                    <input
                      id="p-email"
                      class="yc-input"
                      type="email"
                      autocomplete="email"
                      placeholder="Новий e-mail"
                      aria-label="Новий e-mail"
                      [formField]="emailForm.email"
                      [attr.aria-invalid]="invalid(emailForm.email)"
                      aria-describedby="p-email-error"
                    />
                    <ht-field-error [field]="emailForm.email" errorId="p-email-error" />
                  </div>
                  <div>
                    <ht-password-input [field]="emailForm.password" inputId="p-email-password" placeholder="Поточний пароль" />
                    <ht-field-error [field]="emailForm.password" errorId="p-email-password-error" />
                  </div>
                  <button type="submit" class="yc-btn-outline" [disabled]="emailForm().submitting()">Надіслати код</button>
                </form>
              }
            </section>

            <section aria-labelledby="password-heading">
              <h2 id="password-heading" class="text-xl">Пароль</h2>
              <form class="mt-4 space-y-3" novalidate (submit)="changePassword($event)" data-testid="password-change-form">
                <div>
                  <ht-password-input [field]="passwordForm.currentPassword" inputId="p-current" placeholder="Поточний пароль" />
                  <ht-field-error [field]="passwordForm.currentPassword" errorId="p-current-error" />
                </div>
                <div>
                  <ht-password-input
                    [field]="passwordForm.password"
                    inputId="p-new"
                    placeholder="Новий пароль"
                    autocomplete="new-password"
                  />
                  <ht-field-error [field]="passwordForm.password" errorId="p-new-error" />
                </div>
                <div>
                  <ht-password-input
                    [field]="passwordForm.passwordConfirmation"
                    inputId="p-new-confirmation"
                    placeholder="Повторіть новий пароль"
                    autocomplete="new-password"
                  />
                  <ht-field-error [field]="passwordForm.passwordConfirmation" errorId="p-new-confirmation-error" />
                </div>
                <button type="submit" class="yc-btn-outline" [disabled]="passwordForm().submitting()">Змінити пароль</button>
              </form>
            </section>

            @if (user.role === 'customer') {
              <section class="border-line border p-6" aria-labelledby="bookings-heading">
                <h2 id="bookings-heading" class="text-xl">Бронювання</h2>
                <p class="text-muted mt-2 text-sm">Майбутні, минулі та скасовані бронювання — з їхнім станом, змінами та відгуками.</p>
                <a routerLink="/profile/bookings" class="yc-btn mt-4">Мої бронювання</a>
              </section>
            }
          </div>
        }
      </div>
    }
  `,
})
export class ProfilePage {
  protected readonly session = inject(SessionStore);
  private readonly api = inject(ProfileApi);
  private readonly messages = inject(MessageService);
  private readonly config = inject(ProductConfigStore).config;
  protected readonly digits = this.config.accounts.confirmationCodeDigits;
  /** Which part of the profile is open (from the route). */
  readonly tab = input<'profile' | 'bookings'>('profile');

  protected readonly photo = computed(() => apiFile(this.session.user()?.photoUrl));
  protected readonly roleLabel = computed(() => ROLE_LABELS[this.session.user()?.role ?? 'customer']);
  protected readonly initials = computed(() => {
    const user = this.session.user();
    return user ? `${user.firstName[0] ?? ''}${user.lastName[0] ?? ''}`.toUpperCase() : '';
  });
  protected readonly invalid = showsError;

  private readonly profileModel = signal({ firstName: '', lastName: '', phone: '' });
  protected readonly profileForm = form(this.profileModel, (path) => {
    nameRules(path.firstName, 'імʼя', this.config.fields.nameMax);
    nameRules(path.lastName, 'прізвище', this.config.fields.nameMax);
    phoneRules(path.phone, this.config.fields.phonePattern);
  });

  private readonly emailModel = signal({ email: '', password: '' });
  protected readonly emailForm = form(this.emailModel, (path) => {
    emailRules(path.email);
    required(path.password, { message: 'Введіть поточний пароль' });
  });
  protected readonly pendingEmail = signal<string | null>(null);
  private readonly codeModel = signal({ code: '' });
  protected readonly codeForm = form(this.codeModel, (path) => codeRules(path.code, this.digits));

  private readonly passwordModel = signal({ currentPassword: '', password: '', passwordConfirmation: '' });
  protected readonly passwordForm = form(this.passwordModel, (path) => {
    required(path.currentPassword, { message: 'Введіть поточний пароль' });
    newPasswordRules(path.password, this.config.accounts.password);
    passwordConfirmationRules(path.passwordConfirmation, path.password);
  });

  constructor() {
    effect(() => {
      const user = this.session.user();
      if (user) this.profileModel.set({ firstName: user.firstName, lastName: user.lastName, phone: user.phone ?? '' });
    });
  }

  private done(summary: string): void {
    this.messages.add({ severity: 'success', summary });
  }

  protected async saveProfile(event: Event): Promise<void> {
    event.preventDefault();
    await submit(this.profileForm, async () => {
      const { firstName, lastName, phone } = this.profileModel();
      try {
        this.session.update(await this.api.update({ firstName: firstName.trim(), lastName: lastName.trim(), phone: phone.trim() || null }));
        this.done('Дані збережено');
        return undefined;
      } catch (error) {
        const problem = toProblem(error);
        const errors = fieldErrors(problem, {
          firstName: this.profileForm.firstName,
          lastName: this.profileForm.lastName,
          phone: this.profileForm.phone,
        });
        if (!errors.length) this.messages.add({ severity: 'error', summary: problem.message });
        return errors;
      }
    });
  }

  protected async requestEmail(event: Event): Promise<void> {
    event.preventDefault();
    await submit(this.emailForm, async () => {
      try {
        const { email } = await this.api.requestEmailChange(this.emailModel().email.trim(), this.emailModel().password);
        this.pendingEmail.set(email);
        this.codeModel.set({ code: '' });
        this.codeForm().reset();
        this.emailModel.set({ email: '', password: '' });
        this.emailForm().reset();
        return undefined;
      } catch (error) {
        const problem = toProblem(error);
        const errors = fieldErrors(problem, { email: this.emailForm.email, password: this.emailForm.password });
        if (!errors.length) this.messages.add({ severity: 'error', summary: problem.message });
        return errors;
      }
    });
  }

  protected async confirmEmail(event: Event): Promise<void> {
    event.preventDefault();
    await submit(this.codeForm, async () => {
      try {
        this.session.update(await this.api.confirmEmailChange(this.codeModel().code));
        this.pendingEmail.set(null);
        this.done('E-mail змінено');
        return undefined;
      } catch (error) {
        const problem = toProblem(error);
        return {
          kind: 'server',
          message: problem.fields['code'] ?? problem.fields['email'] ?? problem.message,
          fieldTree: this.codeForm.code,
        };
      }
    });
  }

  protected async changePassword(event: Event): Promise<void> {
    event.preventDefault();
    await submit(this.passwordForm, async () => {
      try {
        await this.api.changePassword(this.passwordModel());
        this.passwordModel.set({ currentPassword: '', password: '', passwordConfirmation: '' });
        this.passwordForm().reset();
        this.done('Пароль змінено');
        return undefined;
      } catch (error) {
        const problem = toProblem(error);
        const errors = fieldErrors(problem, {
          currentPassword: this.passwordForm.currentPassword,
          password: this.passwordForm.password,
          passwordConfirmation: this.passwordForm.passwordConfirmation,
        });
        if (!errors.length) this.messages.add({ severity: 'error', summary: problem.message });
        return errors;
      }
    });
  }

  protected async uploadPhoto(event: Event): Promise<void> {
    const inputElement = event.target as HTMLInputElement;
    const file = inputElement.files?.[0];
    inputElement.value = '';
    if (!file) return;
    const maxMb = Math.round(this.config.accounts.photoMaxBytes / 1024 / 1024);
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      this.messages.add({ severity: 'error', summary: 'Непідтримуваний формат', detail: 'Виберіть фото у форматі JPEG, PNG або WebP.' });
      return;
    }
    if (file.size > this.config.accounts.photoMaxBytes) {
      this.messages.add({ severity: 'error', summary: 'Файл завеликий', detail: `Виберіть фото до ${maxMb} МБ.` });
      return;
    }
    try {
      this.session.update(await this.api.uploadPhoto(file));
      this.done('Фото оновлено');
    } catch (error) {
      const problem = toProblem(error);
      this.messages.add({ severity: 'error', summary: 'Не вдалося завантажити фото', detail: problem.fields['photo'] ?? problem.message });
    }
  }

  protected async deletePhoto(): Promise<void> {
    this.session.update(await this.api.deletePhoto());
    this.done('Фото видалено');
  }
}
