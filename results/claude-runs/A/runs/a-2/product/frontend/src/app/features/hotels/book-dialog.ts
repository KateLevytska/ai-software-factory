import { ChangeDetectionStrategy, Component, computed, effect, inject, input, output, signal } from '@angular/core';
import { FormField, form, submit } from '@angular/forms/signals';
import { Dialog } from 'primeng/dialog';
import { toProblem } from '../../core/api/api-error';
import { BookingsApi } from '../../core/api/bookings.api';
import type { Booking, HotelDetails, Room } from '../../core/api/models';
import { SessionStore } from '../../core/auth/session.store';
import { ProductConfigStore } from '../../core/config/product-config';
import { formatDateRange, guestsLabel, money, nightsLabel, perNight } from '../../core/format/format';
import { phoneRules } from '../../core/validation/rules';
import { FieldError, showsError } from '../../shared/field-error';

export interface StayChoice {
  checkIn: string;
  checkOut: string;
  guests: number;
}

/** The last step of booking: the summary of the stay, the guests and, if missing, the phone. */
@Component({
  selector: 'ht-book-dialog',
  imports: [Dialog, FormField, FieldError],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <p-dialog
      [visible]="!!room()"
      (visibleChange)="!$event && closed.emit()"
      [modal]="true"
      header="Бронювання номера"
      [style]="{ width: 'min(32rem, calc(100vw - 2rem))' }"
    >
      @if (room(); as r) {
        <form class="space-y-4" novalidate (submit)="send($event)" data-testid="book-form">
          <dl class="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
            <dt class="text-muted">Готель</dt>
            <dd class="font-semibold">{{ hotel().name }}, {{ hotel().city }}</dd>
            <dt class="text-muted">Номер</dt>
            <dd>{{ r.name }}</dd>
            <dt class="text-muted">Дати</dt>
            <dd>{{ dates() }} · {{ nights() }}</dd>
            <dt class="text-muted">Ціна</dt>
            <dd>{{ night() }}</dd>
          </dl>
          <select class="yc-input" id="book-guests" aria-label="Кількість гостей" [formField]="form.guests">
            @for (count of guestOptions(); track count) {
              <option [value]="count">{{ guestsText(count) }}</option>
            }
          </select>
          @if (needsPhone()) {
            <div>
              <input
                id="book-phone"
                class="yc-input"
                type="tel"
                autocomplete="tel"
                placeholder="Телефон для зв’язку з готелем"
                aria-label="Телефон"
                [formField]="form.phone"
                [attr.aria-invalid]="invalid(form.phone)"
                aria-describedby="book-phone-error"
              />
              <ht-field-error [field]="form.phone" errorId="book-phone-error" />
              <p class="text-muted mt-1 text-xs">Збережемо його у вашому профілі.</p>
            </div>
          }
          <div class="border-line flex items-baseline justify-between border-t pt-4">
            <span class="text-muted text-sm">Разом за проживання</span>
            <span class="text-xl font-bold" data-testid="book-total">{{ total() }}</span>
          </div>
          <p class="text-muted text-xs">
            Бронювання чекатиме підтвердження готелю. Змінити або скасувати його можна до {{ changeWindow }} год до заїзду.
          </p>
          @if (problem()) {
            <p class="border-danger text-danger border px-3 py-2 text-sm" role="alert">{{ problem() }}</p>
          }
          <div class="flex justify-end gap-2">
            <button type="button" class="yc-btn-outline" (click)="closed.emit()">Скасувати</button>
            <button type="submit" class="yc-btn" [disabled]="form().submitting()">Забронювати</button>
          </div>
        </form>
      }
    </p-dialog>
  `,
})
export class BookDialog {
  private readonly bookings = inject(BookingsApi);
  private readonly session = inject(SessionStore);
  private readonly config = inject(ProductConfigStore).config;
  protected readonly changeWindow = this.config.domain.stay.changeWindowHours;

  readonly hotel = input.required<HotelDetails>();
  readonly room = input<Room | null>(null);
  readonly stay = input.required<StayChoice>();
  readonly booked = output<Booking>();
  readonly closed = output<void>();

  protected readonly needsPhone = computed(() => !this.session.user()?.phone);
  protected readonly guestOptions = computed(() => Array.from({ length: this.room()?.capacity ?? 1 }, (_, i) => i + 1));
  protected readonly guestsText = guestsLabel;
  protected readonly dates = computed(() => formatDateRange(this.stay().checkIn, this.stay().checkOut));
  protected readonly nights = computed(() => nightsLabel(this.room()?.nights ?? 0));
  protected readonly night = computed(() => perNight(this.room()?.pricePerNight ?? 0));
  protected readonly total = computed(() => money(this.room()?.stayPrice ?? 0));
  protected readonly problem = signal('');
  protected readonly invalid = showsError;

  private readonly model = signal({ guests: '1', phone: '' });
  protected readonly form = form(this.model, (path) => {
    phoneRules(path.phone, this.config.fields.phonePattern, { required: true });
  });

  constructor() {
    effect(() => {
      const room = this.room();
      if (!room) return;
      this.problem.set('');
      this.model.set({ guests: String(Math.min(this.stay().guests, room.capacity)), phone: '' });
      this.form().reset();
    });
  }

  protected async send(event: Event): Promise<void> {
    event.preventDefault();
    const room = this.room();
    if (!room) return;
    this.problem.set('');
    if (!this.needsPhone()) this.model.update((value) => ({ ...value, phone: this.session.user()?.phone ?? '' }));
    await submit(this.form, async () => {
      const { guests, phone } = this.model();
      try {
        const booking = await this.bookings.create({
          roomId: room.id,
          checkIn: this.stay().checkIn,
          checkOut: this.stay().checkOut,
          guests: Number(guests),
          ...(this.needsPhone() ? { phone: phone.trim() } : {}),
        });
        if (this.needsPhone()) {
          const user = this.session.user();
          if (user) this.session.update({ ...user, phone: phone.trim() });
        }
        this.booked.emit(booking);
        return undefined;
      } catch (error) {
        const problem = toProblem(error);
        if (problem.fields['phone']) return { kind: 'server', message: problem.fields['phone'], fieldTree: this.form.phone };
        this.problem.set(Object.values(problem.fields)[0] ?? problem.message);
        return undefined;
      }
    });
  }
}
