import { ChangeDetectionStrategy, Component, computed, effect, inject, resource, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { ConfirmationService, MessageService } from 'primeng/api';
import { toProblem } from '../../core/api/api-error';
import { BookingsApi } from '../../core/api/bookings.api';
import type { Booking, BookingScope } from '../../core/api/models';
import { ProductConfigStore } from '../../core/config/product-config';
import { formatInstant } from '../../core/format/format';
import { NotificationStore } from '../../core/notifications/notification.store';
import { BookingCard } from '../../shared/booking-card';
import { BookingEditor } from '../../shared/booking-editor';
import { ReviewDialog } from '../../shared/review-dialog';

const TABS: { scope: BookingScope; label: string; empty: string }[] = [
  { scope: 'upcoming', label: 'Майбутні', empty: 'Майбутніх бронювань немає. Знайдіть номер на свої дати.' },
  { scope: 'past', label: 'Минулі', empty: 'Минулих проживань ще немає.' },
  { scope: 'cancelled', label: 'Скасовані', empty: 'Скасованих і відхилених бронювань немає.' },
];

/** A customer's bookings with their state: upcoming, past, cancelled; changes, cancellation and reviews. */
@Component({
  selector: 'ht-customer-bookings',
  imports: [BookingCard, BookingEditor, ReviewDialog],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="border-line flex flex-wrap gap-1 border-b" role="tablist" aria-label="Бронювання">
      @for (tab of tabs; track tab.scope) {
        <button
          type="button"
          role="tab"
          class="-mb-px border-b-2 px-4 py-3 text-sm font-semibold"
          [class]="scope() === tab.scope ? 'border-ink' : 'text-muted hover:text-ink border-transparent'"
          [attr.aria-selected]="scope() === tab.scope"
          (click)="scope.set(tab.scope)"
        >
          {{ tab.label }} <span class="text-muted font-normal">({{ counts()[tab.scope] }})</span>
        </button>
      }
    </div>

    @if (bookings.error()) {
      <p class="border-danger text-danger mt-6 border p-4 text-sm" role="alert">Не вдалося завантажити бронювання. Оновіть сторінку.</p>
    }
    <div class="mt-6 grid gap-4" role="tabpanel">
      @for (booking of visible(); track booking.id) {
        <ht-booking-card [booking]="booking" [class.ring-2]="booking.id === highlighted()" class="ring-ink">
          @if (booking.actions.canChange) {
            <button type="button" class="yc-btn-outline yc-btn-sm" (click)="editing.set(booking)">Змінити</button>
          }
          @if (booking.actions.canCancel) {
            <button type="button" class="yc-btn-ghost yc-btn-sm" (click)="cancel(booking)">Скасувати</button>
          }
          @if (booking.actions.canReview) {
            <button type="button" class="yc-btn yc-btn-sm" (click)="reviewing.set(booking)">Залишити відгук</button>
          }
          @if (booking.scope === 'upcoming' && !booking.actions.canChange) {
            <p class="text-muted text-xs">Змінити або скасувати вже не можна: зверніться до готелю.</p>
          } @else if (booking.actions.canChange) {
            <p class="text-muted text-xs">Змінити або скасувати можна до {{ deadline(booking) }}.</p>
          }
        </ht-booking-card>
      } @empty {
        @if (!bookings.isLoading()) {
          <p class="border-line text-muted border p-8 text-center text-sm">{{ emptyText() }}</p>
        }
      }
    </div>

    <ht-booking-editor
      mode="change"
      [open]="!!editing()"
      [booking]="editing()"
      [today]="editing()?.hotel?.today ?? ''"
      (saved)="changed($event)"
      (closed)="editing.set(null)"
    />
    <ht-review-dialog [booking]="reviewing()" (saved)="reviewed()" (closed)="reviewing.set(null)" />
  `,
})
export class CustomerBookings {
  private readonly api = inject(BookingsApi);
  private readonly confirm = inject(ConfirmationService);
  private readonly messages = inject(MessageService);
  private readonly notifications = inject(NotificationStore);
  private readonly fragment = toSignal(inject(ActivatedRoute).fragment);
  protected readonly changeWindow = inject(ProductConfigStore).config.domain.stay.changeWindowHours;
  protected readonly tabs = TABS;

  protected readonly scope = signal<BookingScope>('upcoming');
  protected readonly editing = signal<Booking | null>(null);
  protected readonly reviewing = signal<Booking | null>(null);
  // Reloads when a notification arrives: the hotel may have confirmed or changed a booking.
  protected readonly bookings = resource({ params: () => this.notifications.version(), loader: () => this.api.mine() });

  protected readonly counts = computed(() => {
    const counts: Record<BookingScope, number> = { upcoming: 0, past: 0, cancelled: 0 };
    for (const booking of this.bookings.value() ?? []) counts[booking.scope]++;
    return counts;
  });
  protected readonly visible = computed(() => {
    const items = (this.bookings.value() ?? []).filter((booking) => booking.scope === this.scope());
    return this.scope() === 'upcoming' ? [...items].sort((a, b) => a.checkIn.localeCompare(b.checkIn)) : items;
  });
  protected readonly emptyText = computed(() => TABS.find((tab) => tab.scope === this.scope())!.empty);
  protected readonly highlighted = computed(() => Number(this.fragment()?.replace('booking-', '')) || null);
  protected readonly deadline = (booking: Booking) => formatInstant(booking.changeDeadline);

  constructor() {
    // A link to one booking (from a notification) opens its tab and scrolls to it.
    effect(() => {
      const id = this.highlighted();
      const booking = this.bookings.value()?.find((item) => item.id === id);
      if (!booking) return;
      this.scope.set(booking.scope);
      setTimeout(() => document.getElementById(`booking-${id}`)?.scrollIntoView({ block: 'center' }));
    });
  }

  protected cancel(booking: Booking): void {
    this.confirm.confirm({
      header: 'Скасувати бронювання?',
      message: `${booking.hotel.name}, ${booking.reference}. Номер звільниться для інших гостей.`,
      acceptLabel: 'Скасувати бронювання',
      rejectLabel: 'Залишити',
      acceptButtonStyleClass: 'yc-btn',
      rejectButtonStyleClass: 'yc-btn-outline',
      accept: async () => {
        try {
          await this.api.cancel(booking.id);
          this.messages.add({ severity: 'success', summary: 'Бронювання скасовано', detail: booking.reference });
          this.bookings.reload();
        } catch (error) {
          this.messages.add({ severity: 'error', summary: 'Не вдалося скасувати', detail: toProblem(error).message });
          this.bookings.reload();
        }
      },
    });
  }

  protected changed(booking: Booking): void {
    this.editing.set(null);
    this.messages.add({ severity: 'success', summary: 'Бронювання змінено', detail: `${booking.reference} чекає підтвердження готелю.` });
    this.bookings.reload();
  }

  protected reviewed(): void {
    this.reviewing.set(null);
    this.messages.add({ severity: 'success', summary: 'Дякуємо за відгук', detail: 'Його вже бачать інші гості.' });
    this.bookings.reload();
  }
}
