import { ChangeDetectionStrategy, Component, inject, resource, signal } from '@angular/core';
import { FormField, applyWhen, form, required, submit } from '@angular/forms/signals';
import { ConfirmationService, MessageService } from 'primeng/api';
import { Dialog } from 'primeng/dialog';
import { fieldErrors, toProblem } from '../../core/api/api-error';
import { AdminApi } from '../../core/api/admin.api';
import { CatalogApi } from '../../core/api/catalog.api';
import type { AccountStatus, StaffMember } from '../../core/api/models';
import { SessionStore } from '../../core/auth/session.store';
import { ProductConfigStore } from '../../core/config/product-config';
import { ROLE_LABELS } from '../../core/format/format';
import { emailRules, nameRules } from '../../core/validation/rules';
import { FieldError, showsError } from '../../shared/field-error';
import { AdminHeader } from './admin-header';

const STATUS: Record<AccountStatus, string> = { active: 'Активний', blocked: 'Заблокований', archived: 'В архіві' };

interface StaffModel {
  role: 'receptionist' | 'admin';
  firstName: string;
  lastName: string;
  email: string;
  hotelId: string;
}

const EMPTY: StaffModel = { role: 'receptionist', firstName: '', lastName: '', email: '', hotelId: '' };

/** Staff: receptionists (each at a hotel) and admins; added by e-mail, blocked, unblocked, archived. */
@Component({
  selector: 'ht-staff-page',
  imports: [AdminHeader, Dialog, FormField, FieldError],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ht-admin-header heading="Працівники">
      <button type="button" class="yc-btn" (click)="openAdd()">Додати працівника</button>
    </ht-admin-header>

    <div class="yc-container py-8">
      <label class="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          class="accent-ink h-4 w-4"
          [checked]="includeArchived()"
          (change)="includeArchived.set(!includeArchived())"
        />
        Показати архівних
      </label>
      @if (staff.error()) {
        <p class="border-danger text-danger mt-4 border p-4 text-sm" role="alert">Не вдалося завантажити працівників.</p>
      }
      <div class="border-line mt-4 overflow-x-auto border">
        <table class="w-full text-left text-sm" data-testid="staff-table">
          <thead class="bg-mist text-muted text-xs">
            <tr>
              <th class="px-4 py-3 font-semibold">Працівник</th>
              <th class="px-4 py-3 font-semibold">Роль</th>
              <th class="px-4 py-3 font-semibold">Готель</th>
              <th class="px-4 py-3 font-semibold">Стан</th>
              <th class="px-4 py-3 font-semibold"><span class="sr-only">Дії</span></th>
            </tr>
          </thead>
          <tbody>
            @for (member of staff.value() ?? []; track member.id) {
              <tr class="border-line border-t align-top">
                <td class="px-4 py-3">
                  <p class="font-semibold">{{ member.firstName }} {{ member.lastName }}</p>
                  <p class="text-muted text-xs">{{ member.email }}</p>
                  @if (member.invitationPending) {
                    <p class="mt-1 text-xs">Ще не встановив пароль</p>
                  }
                </td>
                <td class="px-4 py-3">{{ roles[member.role] }}</td>
                <td class="px-4 py-3">{{ member.hotelName ?? '—' }}</td>
                <td class="px-4 py-3">
                  <span
                    class="border px-2 py-0.5 text-xs font-semibold"
                    [class]="member.status === 'active' ? 'border-ink' : 'border-line text-muted'"
                    >{{ statuses[member.status] }}</span
                  >
                </td>
                <td class="px-4 py-3">
                  @if (member.id !== me()) {
                    <div class="flex flex-wrap justify-end gap-1">
                      @if (member.status === 'active' && member.invitationPending) {
                        <button type="button" class="yc-btn-ghost yc-btn-sm" (click)="act(member, 'invite')">Надіслати запрошення</button>
                      }
                      @if (member.status === 'active') {
                        <button type="button" class="yc-btn-outline yc-btn-sm" (click)="act(member, 'block')">Заблокувати</button>
                      }
                      @if (member.status === 'blocked') {
                        <button type="button" class="yc-btn-outline yc-btn-sm" (click)="act(member, 'unblock')">Розблокувати</button>
                      }
                      @if (member.status !== 'archived') {
                        <button type="button" class="yc-btn-ghost yc-btn-sm" (click)="archive(member)">В архів</button>
                      }
                    </div>
                  } @else {
                    <p class="text-muted text-right text-xs">Це ви</p>
                  }
                </td>
              </tr>
            } @empty {
              <tr>
                <td colspan="5" class="text-muted px-4 py-8 text-center">
                  {{ staff.isLoading() ? 'Завантажуємо…' : 'Працівників ще немає' }}
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    </div>

    <p-dialog
      [visible]="adding()"
      (visibleChange)="adding.set($event)"
      [modal]="true"
      header="Новий працівник"
      [style]="{ width: 'min(32rem, calc(100vw - 2rem))' }"
    >
      <form class="space-y-3" novalidate (submit)="add($event)" data-testid="staff-form">
        <select class="yc-input" id="staff-role" aria-label="Роль" [formField]="form.role">
          <option value="receptionist">{{ roles.receptionist }}</option>
          <option value="admin">{{ roles.admin }}</option>
        </select>
        @if (model().role === 'receptionist') {
          <div>
            <select class="yc-input" id="staff-hotel" aria-label="Готель" [formField]="form.hotelId" aria-describedby="staff-hotel-error">
              <option value="">Виберіть готель</option>
              @for (hotel of hotels.value() ?? []; track hotel.id) {
                <option [value]="hotel.id">{{ hotel.name }}, {{ hotel.city }}</option>
              }
            </select>
            <ht-field-error [field]="form.hotelId" errorId="staff-hotel-error" />
          </div>
        }
        <div class="grid gap-3 sm:grid-cols-2">
          <div>
            <input
              id="staff-first"
              class="yc-input"
              placeholder="Імʼя"
              aria-label="Імʼя"
              [formField]="form.firstName"
              aria-describedby="staff-first-error"
            />
            <ht-field-error [field]="form.firstName" errorId="staff-first-error" />
          </div>
          <div>
            <input
              id="staff-last"
              class="yc-input"
              placeholder="Прізвище"
              aria-label="Прізвище"
              [formField]="form.lastName"
              aria-describedby="staff-last-error"
            />
            <ht-field-error [field]="form.lastName" errorId="staff-last-error" />
          </div>
        </div>
        <div>
          <input
            id="staff-email"
            class="yc-input"
            type="email"
            placeholder="E-mail"
            aria-label="E-mail"
            [formField]="form.email"
            [attr.aria-invalid]="invalid(form.email)"
            aria-describedby="staff-email-error"
          />
          <ht-field-error [field]="form.email" errorId="staff-email-error" />
        </div>
        <p class="text-muted text-xs">Працівник отримає лист з кодом і сам встановить пароль на сторінці «Встановити пароль».</p>
        @if (problem()) {
          <p class="border-danger text-danger border px-3 py-2 text-sm" role="alert">{{ problem() }}</p>
        }
        <div class="flex justify-end gap-2">
          <button type="button" class="yc-btn-outline" (click)="adding.set(false)">Скасувати</button>
          <button type="submit" class="yc-btn" [disabled]="form().submitting()">Додати</button>
        </div>
      </form>
    </p-dialog>
  `,
})
export class StaffPage {
  private readonly api = inject(AdminApi);
  private readonly catalog = inject(CatalogApi);
  private readonly messages = inject(MessageService);
  private readonly confirm = inject(ConfirmationService);
  private readonly session = inject(SessionStore);
  private readonly nameMax = inject(ProductConfigStore).config.fields.nameMax;
  protected readonly roles = ROLE_LABELS;
  protected readonly statuses = STATUS;
  protected readonly me = () => this.session.user()?.id;

  protected readonly includeArchived = signal(false);
  protected readonly staff = resource({ params: () => this.includeArchived(), loader: ({ params }) => this.api.staff(params) });
  protected readonly hotels = resource({ loader: () => this.catalog.hotelOptions() });

  protected readonly adding = signal(false);
  protected readonly model = signal<StaffModel>(EMPTY);
  protected readonly form = form(this.model, (path) => {
    nameRules(path.firstName, 'імʼя', this.nameMax);
    nameRules(path.lastName, 'прізвище', this.nameMax);
    emailRules(path.email);
    applyWhen(
      path,
      ({ value }) => value().role === 'receptionist',
      (whole) => required(whole.hotelId, { message: 'Виберіть готель, у якому працюватиме адміністратор рецепції' }),
    );
  });
  protected readonly problem = signal('');
  protected readonly invalid = showsError;

  protected openAdd(): void {
    this.model.set(EMPTY);
    this.form().reset();
    this.problem.set('');
    this.adding.set(true);
  }

  protected async add(event: Event): Promise<void> {
    event.preventDefault();
    this.problem.set('');
    await submit(this.form, async () => {
      const { role, firstName, lastName, email, hotelId } = this.model();
      try {
        const member = await this.api.addStaff({
          role,
          firstName: firstName.trim(),
          lastName: lastName.trim(),
          email: email.trim(),
          hotelId: role === 'receptionist' ? Number(hotelId) : null,
        });
        this.adding.set(false);
        this.messages.add({ severity: 'success', summary: 'Працівника додано', detail: `Запрошення надіслано на ${member.email}` });
        this.staff.reload();
        return undefined;
      } catch (error) {
        const problem = toProblem(error);
        const errors = fieldErrors(problem, {
          email: this.form.email,
          hotelId: this.form.hotelId,
          firstName: this.form.firstName,
          lastName: this.form.lastName,
        });
        if (!errors.length) this.problem.set(problem.message);
        return errors;
      }
    });
  }

  protected async act(member: StaffMember, action: 'block' | 'unblock' | 'archive' | 'invite'): Promise<void> {
    const summaries = { block: 'Заблоковано', unblock: 'Розблоковано', archive: 'Переміщено в архів', invite: 'Запрошення надіслано' };
    try {
      await this.api.staffAction(member.id, action);
      this.messages.add({ severity: 'success', summary: summaries[action], detail: `${member.firstName} ${member.lastName}` });
    } catch (error) {
      this.messages.add({ severity: 'error', summary: 'Не вдалося', detail: toProblem(error).message });
    }
    this.staff.reload();
  }

  protected archive(member: StaffMember): void {
    this.confirm.confirm({
      header: 'Перемістити в архів?',
      message: `${member.firstName} ${member.lastName} більше не зможе увійти. Повернути працівника з архіву не можна.`,
      acceptLabel: 'В архів',
      rejectLabel: 'Скасувати',
      acceptButtonStyleClass: 'yc-btn',
      rejectButtonStyleClass: 'yc-btn-outline',
      accept: () => this.act(member, 'archive'),
    });
  }
}
