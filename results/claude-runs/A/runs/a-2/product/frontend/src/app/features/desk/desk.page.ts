import { ChangeDetectionStrategy, Component, computed, inject, input, numberAttribute, resource, signal, viewChild } from '@angular/core';
import { FormField, form } from '@angular/forms/signals';
import { ConfirmationService, MessageService, type MenuItem } from 'primeng/api';
import { DatePicker } from 'primeng/datepicker';
import { Menu } from 'primeng/menu';
import { toProblem } from '../../core/api/api-error';
import { DeskApi, type DeskQuery } from '../../core/api/bookings.api';
import type { Booking, BookingStatus } from '../../core/api/models';
import { STATUS_LABELS, toIsoDate } from '../../core/format/format';
import { NotificationStore } from '../../core/notifications/notification.store';
import { BookingCard } from '../../shared/booking-card';
import { BookingEditor, type EditorMode } from '../../shared/booking-editor';
import { Icon } from '../../shared/icon';
import { Pager } from '../../shared/pager';
import { RejectDialog } from './reject-dialog';

interface Filters {
  period: Date[] | null;
  roomId: string;
  status: '' | BookingStatus;
  guest: string;
}

const NO_FILTERS: Filters = { period: null, roomId: '', status: '', guest: '' };

/** The front desk: every booking of the receptionist's hotel, its filters and actions. */
@Component({
  selector: 'ht-desk-page',
  imports: [BookingCard, BookingEditor, RejectDialog, Pager, DatePicker, FormField, Menu, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="border-line bg-mist border-b">
      <div class="yc-container py-8">
        <div class="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p class="text-muted text-sm">Рецепція</p>
            <h1 class="text-3xl" data-testid="desk-hotel">{{ hotel.value()?.name ?? '…' }}</h1>
          </div>
          <button type="button" class="yc-btn" (click)="openEditor('deskNew', null)" [disabled]="!hotel.value()">Нове бронювання</button>
        </div>
        <form
          class="mt-6 grid gap-2 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1.2fr_auto_auto]"
          novalidate
          (submit)="apply($event)"
          role="search"
          aria-label="Фільтри бронювань"
        >
          <p-datepicker
            [formField]="filterForm.period"
            selectionMode="range"
            [readonlyInput]="true"
            dateFormat="d M yy"
            placeholder="Період проживання"
            ariaLabel="Період проживання"
            inputId="desk-period"
            [showIcon]="true"
            iconDisplay="input"
            [showButtonBar]="true"
            appendTo="body"
            [fluid]="true"
            inputStyleClass="yc-input"
          />
          <select class="yc-input" aria-label="Номер" [formField]="filterForm.roomId">
            <option value="">Усі номери</option>
            @for (room of rooms.value() ?? []; track room.id) {
              <option [value]="room.id">№ {{ room.number }} · {{ room.name }}</option>
            }
          </select>
          <select class="yc-input" aria-label="Стан" [formField]="filterForm.status">
            <option value="">Усі стани</option>
            @for (status of statuses; track status) {
              <option [value]="status">{{ statusLabels[status] }}</option>
            }
          </select>
          <input class="yc-input" placeholder="Гість: імʼя, телефон, e-mail" aria-label="Гість" [formField]="filterForm.guest" />
          <button type="submit" class="yc-btn">Показати</button>
          <button type="button" class="yc-btn-ghost" (click)="reset()">Скинути</button>
        </form>
      </div>
    </section>

    <div class="yc-container py-8">
      <p class="text-muted text-sm" aria-live="polite">
        @if (bookings.value(); as page) {
          Бронювань: {{ page.total }}
        }
      </p>
      @if (bookings.error()) {
        <p class="border-danger text-danger mt-4 border p-4 text-sm" role="alert">Не вдалося завантажити бронювання. Оновіть сторінку.</p>
      }
      <div class="mt-4 grid gap-4" [class.opacity-60]="bookings.isLoading()">
        @for (booking of bookings.value()?.items ?? []; track booking.id) {
          <ht-booking-card [booking]="booking" view="desk" [class.ring-2]="booking.id === focus()" class="ring-ink">
            @if (booking.actions.canConfirm) {
              <button type="button" class="yc-btn yc-btn-sm" (click)="confirmBooking(booking)">Підтвердити</button>
            }
            @if (booking.actions.canChange) {
              <button type="button" class="yc-btn-outline yc-btn-sm" (click)="openEditor('deskChange', booking)">Змінити</button>
            }
            @if (booking.actions.canCancel) {
              <button type="button" class="yc-btn-outline yc-btn-sm" (click)="cancel(booking)">Скасувати</button>
            }
            @if (booking.actions.canRequestCall || booking.actions.canReject) {
              <button
                type="button"
                class="yc-btn-ghost yc-btn-sm"
                aria-haspopup="menu"
                [attr.aria-label]="'Інші дії з бронюванням ' + booking.reference"
                (click)="openMenu($event, booking)"
              >
                Ще <ht-icon name="chevron-down" size="0.8rem" />
              </button>
            }
          </ht-booking-card>
        } @empty {
          @if (!bookings.isLoading()) {
            <p class="border-line text-muted border p-8 text-center text-sm">Бронювань за цими умовами немає.</p>
          }
        }
      </div>
      @if (bookings.value(); as page) {
        <ht-pager [page]="page.page" [total]="page.total" [pageSize]="page.pageSize" (go)="goToPage($event)" />
      }
    </div>

    <p-menu #menu [model]="menuItems()" [popup]="true" appendTo="body" />
    <ht-reject-dialog [booking]="rejecting()" (rejected)="done('Бронювання відхилено', $event)" (closed)="rejecting.set(null)" />
    <ht-booking-editor
      [mode]="editorMode()"
      [open]="editorOpen()"
      [booking]="editing()"
      [hotelId]="hotel.value()?.id ?? null"
      [today]="hotel.value()?.today ?? ''"
      (saved)="saved($event)"
      (closed)="editorOpen.set(false)"
    />
  `,
})
export class DeskPage {
  private readonly desk = inject(DeskApi);
  private readonly confirm = inject(ConfirmationService);
  private readonly messages = inject(MessageService);
  private readonly notifications = inject(NotificationStore);
  protected readonly statuses: BookingStatus[] = ['pending', 'call_requested', 'confirmed', 'rejected', 'cancelled'];
  protected readonly statusLabels = STATUS_LABELS;
  /** A booking to show first: from a notification. */
  readonly booking = input(undefined, { transform: (value: unknown) => (value ? numberAttribute(value) : undefined) });

  protected readonly hotel = resource({ loader: () => this.desk.hotel() });
  protected readonly rooms = resource({ loader: () => this.desk.rooms() });

  private readonly filterModel = signal<Filters>(NO_FILTERS);
  protected readonly filterForm = form(this.filterModel);
  private readonly query = signal<DeskQuery>({});
  protected readonly bookings = resource({
    // A new notification (a booking was made, changed or cancelled) reloads the list.
    params: () => ({ ...this.query(), version: this.notifications.version() }),
    loader: ({ params: { version: _version, ...query } }) => this.desk.bookings(query),
  });
  protected readonly focus = computed(() => this.booking() ?? null);

  private readonly menu = viewChild.required<Menu>('menu');
  protected readonly menuFor = signal<Booking | null>(null);
  protected readonly menuItems = computed<MenuItem[]>(() => {
    const booking = this.menuFor();
    if (!booking) return [];
    return [
      { label: 'Попросити дзвінок', visible: !!booking.actions.canRequestCall, command: () => this.requestCall(booking) },
      { label: 'Відхилити з причиною', visible: !!booking.actions.canReject, command: () => this.rejecting.set(booking) },
    ];
  });
  protected readonly rejecting = signal<Booking | null>(null);
  protected readonly editorOpen = signal(false);
  protected readonly editorMode = signal<EditorMode>('deskNew');
  protected readonly editing = signal<Booking | null>(null);

  constructor() {
    // From a notification: show the bookings of that stay's dates first.
    const id = this.booking();
    if (id) void this.desk.booking(id).then((booking) => this.query.set({ from: booking.checkIn, to: booking.checkIn }));
  }

  protected apply(event: Event): void {
    event.preventDefault();
    const { period, roomId, status, guest } = this.filterModel();
    const [from, to] = period ?? [];
    this.query.set({
      from: from ? toIsoDate(from) : undefined,
      to: to ? toIsoDate(to) : from ? toIsoDate(from) : undefined,
      roomId: roomId ? Number(roomId) : undefined,
      status: status || undefined,
      guest: guest.trim() || undefined,
    });
  }

  protected reset(): void {
    this.filterModel.set(NO_FILTERS);
    this.query.set({});
  }

  protected goToPage(page: number): void {
    this.query.update((query) => ({ ...query, page }));
  }

  protected openMenu(event: Event, booking: Booking): void {
    this.menuFor.set(booking);
    this.menu().toggle(event);
  }

  protected openEditor(mode: EditorMode, booking: Booking | null): void {
    this.editorMode.set(mode);
    this.editing.set(booking);
    this.editorOpen.set(true);
  }

  protected done(summary: string, booking: Booking): void {
    this.rejecting.set(null);
    this.messages.add({ severity: 'success', summary, detail: `${booking.reference} · ${booking.guest.name}` });
    this.bookings.reload();
  }

  protected saved(booking: Booking): void {
    this.editorOpen.set(false);
    this.done(this.editorMode() === 'deskNew' ? 'Бронювання створено' : 'Бронювання змінено', booking);
  }

  private async run(action: () => Promise<Booking>, summary: string): Promise<void> {
    try {
      this.done(summary, await action());
    } catch (error) {
      this.messages.add({ severity: 'error', summary: 'Не вдалося', detail: toProblem(error).message });
      this.bookings.reload();
    }
  }

  protected confirmBooking(booking: Booking): Promise<void> {
    return this.run(() => this.desk.confirm(booking.id), 'Бронювання підтверджено');
  }

  private requestCall(booking: Booking): Promise<void> {
    return this.run(() => this.desk.requestCall(booking.id), 'Гостю надіслано прохання про дзвінок');
  }

  protected cancel(booking: Booking): void {
    this.confirm.confirm({
      header: 'Скасувати бронювання?',
      message: `${booking.reference} · ${booking.guest.name}. Гість отримає сповіщення.`,
      acceptLabel: 'Скасувати бронювання',
      rejectLabel: 'Залишити',
      acceptButtonStyleClass: 'yc-btn',
      rejectButtonStyleClass: 'yc-btn-outline',
      accept: () => this.run(() => this.desk.cancel(booking.id), 'Бронювання скасовано'),
    });
  }
}
