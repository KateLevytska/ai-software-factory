import { ChangeDetectionStrategy, Component, computed, effect, inject, input, output, resource, signal } from '@angular/core';
import { FormField, applyWhen, form, required, submit, validate, type FieldTree } from '@angular/forms/signals';
import { DatePicker } from 'primeng/datepicker';
import { Dialog } from 'primeng/dialog';
import { fieldErrors, toProblem } from '../core/api/api-error';
import { BookingsApi, DeskApi } from '../core/api/bookings.api';
import { CatalogApi } from '../core/api/catalog.api';
import type { Booking, StayRequest } from '../core/api/models';
import { ProductConfigStore } from '../core/config/product-config';
import { addDays, daysBetween, fromIsoDate, guestsLabel, money, nightsLabel, perNight, toIsoDate } from '../core/format/format';
import { emailRules, nameRules, phoneRules } from '../core/validation/rules';
import { FieldError, showsError } from './field-error';

/**
 * Changing a booking or making one at the desk:
 * - `change`: a customer moves their booking (city, hotel, dates, guests, room); it waits for the hotel again;
 * - `deskChange`: the desk moves a booking within its hotel; it stays confirmed;
 * - `deskNew`: the desk books a room for a customer or a visitor without an account.
 */
export type EditorMode = 'change' | 'deskChange' | 'deskNew';

interface EditorModel {
  city: string;
  hotelId: string;
  dates: Date[] | null;
  guests: string;
  roomId: string;
  whom: 'customer' | 'visitor';
  customerEmail: string;
  visitorName: string;
  visitorPhone: string;
  visitorEmail: string;
}

const EMPTY: EditorModel = {
  city: '',
  hotelId: '',
  dates: null,
  guests: '1',
  roomId: '',
  whom: 'customer',
  customerEmail: '',
  visitorName: '',
  visitorPhone: '',
  visitorEmail: '',
};

@Component({
  selector: 'ht-booking-editor',
  imports: [Dialog, DatePicker, FormField, FieldError],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <p-dialog
      [visible]="open()"
      (visibleChange)="!$event && closed.emit()"
      [modal]="true"
      [header]="title()"
      [style]="{ width: 'min(36rem, calc(100vw - 2rem))' }"
    >
      @if (open()) {
        <form class="space-y-4" novalidate (submit)="send($event)" data-testid="booking-editor">
          @if (mode() === 'change') {
            <div class="grid gap-3 sm:grid-cols-2">
              <select class="yc-input" id="editor-city" aria-label="Місто" [formField]="form.city" (change)="cityChanged()">
                @for (city of cities(); track city) {
                  <option [value]="city">{{ city }}</option>
                }
              </select>
              <div>
                <select
                  class="yc-input"
                  id="editor-hotel"
                  aria-label="Готель"
                  [formField]="form.hotelId"
                  aria-describedby="editor-hotel-error"
                >
                  <option value="">Виберіть готель</option>
                  @for (hotel of hotelsInCity(); track hotel.id) {
                    <option [value]="hotel.id">{{ hotel.name }}</option>
                  }
                </select>
                <ht-field-error [field]="form.hotelId" errorId="editor-hotel-error" />
              </div>
            </div>
          }
          <div class="grid gap-3 sm:grid-cols-[1.6fr_1fr]">
            <div>
              <p-datepicker
                [formField]="form.dates"
                selectionMode="range"
                [readonlyInput]="true"
                dateFormat="d M yy"
                placeholder="Заїзд — виїзд"
                ariaLabel="Дати проживання: заїзд і виїзд"
                inputId="editor-dates"
                [minDate]="minDate()"
                [maxDate]="maxDate()"
                [showIcon]="true"
                iconDisplay="input"
                appendTo="body"
                [fluid]="true"
                inputStyleClass="yc-input"
              />
              <ht-field-error [field]="form.dates" errorId="editor-dates-error" />
            </div>
            <select class="yc-input" id="editor-guests" aria-label="Кількість гостей" [formField]="form.guests">
              @for (count of guestOptions(); track count) {
                <option [value]="count">{{ guestsText(count) }}</option>
              }
            </select>
          </div>
          <div>
            <select
              class="yc-input"
              id="editor-room"
              aria-label="Номер"
              [formField]="form.roomId"
              aria-describedby="editor-room-error"
              data-testid="editor-room"
            >
              <option value="">{{ roomPlaceholder() }}</option>
              @for (room of rooms.value() ?? []; track room.id) {
                <option [value]="room.id">{{ roomText(room) }}</option>
              }
            </select>
            <ht-field-error [field]="form.roomId" errorId="editor-room-error" />
          </div>

          @if (mode() === 'deskNew') {
            <fieldset class="border-line space-y-3 border-t pt-4">
              <legend class="pt-2 text-sm font-semibold">Для кого бронювання</legend>
              <div class="flex gap-4 text-sm" role="radiogroup" aria-label="Для кого бронювання">
                <label class="flex items-center gap-2"
                  ><input
                    type="radio"
                    name="whom"
                    class="accent-ink"
                    [checked]="model().whom === 'customer'"
                    (change)="setWhom('customer')"
                  />Клієнт з обліковим записом</label
                >
                <label class="flex items-center gap-2"
                  ><input
                    type="radio"
                    name="whom"
                    class="accent-ink"
                    [checked]="model().whom === 'visitor'"
                    (change)="setWhom('visitor')"
                  />Гість без облікового запису</label
                >
              </div>
              @if (model().whom === 'customer') {
                <div>
                  <input
                    id="editor-customer-email"
                    class="yc-input"
                    type="email"
                    placeholder="E-mail клієнта"
                    aria-label="E-mail клієнта"
                    [formField]="form.customerEmail"
                    [attr.aria-invalid]="invalid(form.customerEmail)"
                    aria-describedby="editor-customer-email-error"
                  />
                  <ht-field-error [field]="form.customerEmail" errorId="editor-customer-email-error" />
                </div>
              } @else {
                <div>
                  <input
                    id="editor-visitor-name"
                    class="yc-input"
                    placeholder="Імʼя та прізвище гостя"
                    aria-label="Імʼя та прізвище гостя"
                    [formField]="form.visitorName"
                    aria-describedby="editor-visitor-name-error"
                  />
                  <ht-field-error [field]="form.visitorName" errorId="editor-visitor-name-error" />
                </div>
                <div>
                  <input
                    id="editor-visitor-phone"
                    class="yc-input"
                    type="tel"
                    placeholder="Телефон гостя"
                    aria-label="Телефон гостя"
                    [formField]="form.visitorPhone"
                    aria-describedby="editor-visitor-phone-error"
                  />
                  <ht-field-error [field]="form.visitorPhone" errorId="editor-visitor-phone-error" />
                </div>
                <div>
                  <input
                    id="editor-visitor-email"
                    class="yc-input"
                    type="email"
                    placeholder="E-mail гостя (необовʼязково)"
                    aria-label="E-mail гостя"
                    [formField]="form.visitorEmail"
                    aria-describedby="editor-visitor-email-error"
                  />
                  <ht-field-error [field]="form.visitorEmail" errorId="editor-visitor-email-error" />
                </div>
              }
            </fieldset>
          }

          @if (mode() === 'change') {
            <p class="text-muted text-xs">Після зміни бронювання знову чекатиме підтвердження готелю.</p>
          }
          @if (problem()) {
            <p class="border-danger text-danger border px-3 py-2 text-sm" role="alert">{{ problem() }}</p>
          }
          <div class="flex justify-end gap-2">
            <button type="button" class="yc-btn-outline" (click)="closed.emit()">Скасувати</button>
            <button type="submit" class="yc-btn" [disabled]="form().submitting()">
              {{ mode() === 'deskNew' ? 'Забронювати' : 'Зберегти зміни' }}
            </button>
          </div>
        </form>
      }
    </p-dialog>
  `,
})
export class BookingEditor {
  private readonly catalog = inject(CatalogApi);
  private readonly bookings = inject(BookingsApi);
  private readonly desk = inject(DeskApi);
  private readonly config = inject(ProductConfigStore).config;

  readonly mode = input.required<EditorMode>();
  readonly open = input(false);
  /** The booking to change (not for a new one). */
  readonly booking = input<Booking | null>(null);
  /** The desk's hotel and its today, for a new booking. */
  readonly hotelId = input<number | null>(null);
  readonly today = input.required<string>();
  readonly saved = output<Booking>();
  readonly closed = output<void>();

  protected readonly title = computed(
    () => ({ change: 'Змінити бронювання', deskChange: 'Змінити бронювання', deskNew: 'Нове бронювання' })[this.mode()],
  );
  protected readonly guestOptions = computed(() => Array.from({ length: this.config.domain.stay.maxGuestsPerRoom }, (_, i) => i + 1));
  protected readonly guestsText = guestsLabel;
  protected readonly minDate = computed(() => fromIsoDate(this.today()));
  protected readonly maxDate = computed(() =>
    fromIsoDate(addDays(this.today(), this.config.domain.stay.windowDays + this.config.domain.stay.maxNights)),
  );
  protected readonly problem = signal('');
  protected readonly invalid = showsError;

  protected readonly model = signal<EditorModel>(EMPTY);
  protected readonly form = form(this.model, (path) => {
    required(path.hotelId, { message: 'Виберіть готель' });
    required(path.dates, { message: 'Виберіть дати заїзду й виїзду' });
    validate(path.dates, ({ value }) => {
      const [start, end] = value() ?? [];
      if (!start) return undefined;
      if (!end) return { kind: 'range', message: 'Виберіть дату виїзду: другу дату в календарі' };
      const nights = daysBetween(toIsoDate(start), toIsoDate(end));
      if (nights < 1) return { kind: 'range', message: 'Дата виїзду має бути пізніше дати заїзду' };
      const { maxNights } = this.config.domain.stay;
      return nights > maxNights ? { kind: 'range', message: `Проживання триває не більше ${maxNights} ночей` } : undefined;
    });
    required(path.roomId, { message: 'Виберіть номер зі списку вільних' });
    applyWhen(
      path,
      ({ value }) => this.mode() === 'deskNew' && value().whom === 'customer',
      (whole) => emailRules(whole.customerEmail),
    );
    applyWhen(
      path,
      ({ value }) => this.mode() === 'deskNew' && value().whom === 'visitor',
      (whole) => {
        nameRules(whole.visitorName, 'імʼя', 120);
        phoneRules(whole.visitorPhone, this.config.fields.phonePattern, { required: true });
        emailRules(whole.visitorEmail, { required: false });
      },
    );
  });

  private readonly hotelOptions = resource({
    params: () => (this.open() && this.mode() === 'change' ? true : undefined),
    loader: () => this.catalog.hotelOptions(),
  });
  protected readonly cities = computed(() => [...new Set((this.hotelOptions.value() ?? []).map((hotel) => hotel.city))]);
  protected readonly hotelsInCity = computed(() => (this.hotelOptions.value() ?? []).filter((hotel) => hotel.city === this.model().city));

  private readonly stay = computed(() => {
    const { hotelId, dates, guests } = this.model();
    const [start, end] = dates ?? [];
    if (!this.open() || !hotelId || !start || !end || toIsoDate(end) <= toIsoDate(start)) return undefined;
    return { hotelId: Number(hotelId), checkIn: toIsoDate(start), checkOut: toIsoDate(end), guests: Number(guests) };
  });
  protected readonly rooms = resource({
    params: () => this.stay(),
    loader: ({ params: { hotelId, ...query } }) =>
      this.catalog.rooms(hotelId, { ...query, excludeBookingId: this.booking()?.id }).catch(() => []),
  });
  protected readonly roomPlaceholder = computed(() => {
    if (!this.stay()) return 'Спершу виберіть дати';
    if (this.rooms.isLoading()) return 'Шукаємо вільні номери…';
    return this.rooms.value()?.length ? 'Виберіть номер' : 'Немає вільних номерів на ці дати';
  });

  constructor() {
    effect(() => {
      if (!this.open()) return;
      const booking = this.booking();
      this.problem.set('');
      this.model.set(
        booking
          ? {
              ...EMPTY,
              city: booking.hotel.city,
              hotelId: String(booking.hotel.id),
              dates: [fromIsoDate(booking.checkIn), fromIsoDate(booking.checkOut)],
              guests: String(booking.guests),
              roomId: String(booking.room.id),
            }
          : { ...EMPTY, hotelId: String(this.hotelId() ?? '') },
      );
      this.form().reset();
    });
    // A room that is not free for the new stay cannot stay chosen.
    effect(() => {
      const rooms = this.rooms.value();
      const roomId = this.model().roomId;
      if (rooms && roomId && !rooms.some((room) => String(room.id) === roomId)) {
        this.model.update((model) => ({ ...model, roomId: '' }));
      }
    });
  }

  protected roomText(room: {
    number: string;
    name: string;
    pricePerNight: number;
    stayPrice: number | null;
    nights: number | null;
  }): string {
    const stay = room.stayPrice !== null && room.nights !== null ? ` · ${money(room.stayPrice)} за ${nightsLabel(room.nights)}` : '';
    return `№ ${room.number} · ${room.name} · ${perNight(room.pricePerNight)}${stay}`;
  }

  protected cityChanged(): void {
    const first = this.hotelsInCity()[0];
    this.model.update((model) => ({ ...model, hotelId: first ? String(first.id) : '', roomId: '' }));
  }

  protected setWhom(whom: 'customer' | 'visitor'): void {
    this.model.update((model) => ({ ...model, whom }));
  }

  protected async send(event: Event): Promise<void> {
    event.preventDefault();
    this.problem.set('');
    await submit(this.form, async () => {
      const model = this.model();
      const [start, end] = model.dates ?? [];
      const stay: StayRequest = {
        roomId: Number(model.roomId),
        checkIn: toIsoDate(start!),
        checkOut: toIsoDate(end!),
        guests: Number(model.guests),
      };
      try {
        const booking = this.booking();
        let result: Booking;
        if (this.mode() === 'change') result = await this.bookings.change(booking!.id, stay);
        else if (this.mode() === 'deskChange') result = await this.desk.change(booking!.id, stay);
        else
          result = await this.desk.create(
            model.whom === 'customer'
              ? { ...stay, customerEmail: model.customerEmail.trim() }
              : {
                  ...stay,
                  visitor: { name: model.visitorName.trim(), phone: model.visitorPhone.trim(), email: model.visitorEmail.trim() || null },
                },
          );
        this.saved.emit(result);
        return undefined;
      } catch (error) {
        return this.serverErrors(toProblem(error));
      }
    });
  }

  private serverErrors(problem: ReturnType<typeof toProblem>) {
    const targets: Record<string, FieldTree<unknown>> = {
      roomId: this.form.roomId,
      checkIn: this.form.dates,
      checkOut: this.form.dates,
      guests: this.form.roomId,
      customerEmail: this.form.customerEmail,
      name: this.form.visitorName,
      phone: this.form.visitorPhone,
      email: this.model().whom === 'visitor' ? this.form.visitorEmail : this.form.customerEmail,
    };
    const errors = fieldErrors(problem, targets);
    if (!errors.length) this.problem.set(problem.message);
    return errors;
  }
}
