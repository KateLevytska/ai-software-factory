import { ChangeDetectionStrategy, Component, computed, effect, inject, input, numberAttribute, resource, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { MessageService } from 'primeng/api';
import { Dialog } from 'primeng/dialog';
import { CatalogApi } from '../../core/api/catalog.api';
import type { Booking, Room } from '../../core/api/models';
import { SessionStore } from '../../core/auth/session.store';
import { ProductConfigStore } from '../../core/config/product-config';
import { formatDate, formatInstant, formatScore, guestsLabel, money, nightsLabel, perNight, reviewsLabel } from '../../core/format/format';
import { Icon } from '../../shared/icon';
import { PhotoGallery } from '../../shared/photo-gallery';
import { RoomCard } from '../../shared/room-card';
import { StaySearch, type StaySearchValue } from '../../shared/stay-search';
import { BookDialog } from './book-dialog';

const optionalNumber = (value: unknown) => (value === undefined || value === null || value === '' ? undefined : numberAttribute(value));

/** A hotel's page: photos, about, amenities, the search of its free rooms and booking. */
@Component({
  selector: 'ht-hotel-page',
  imports: [StaySearch, RoomCard, PhotoGallery, Dialog, Icon, BookDialog, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (hotel.error()) {
      <div class="yc-container py-20 text-center">
        <h1 class="text-2xl">Готель не знайдено</h1>
        <a routerLink="/hotels" class="yc-link mt-4 inline-block">До списку готелів</a>
      </div>
    }
    @if (hotel.value(); as h) {
      <div class="yc-container py-8">
        <nav class="text-muted text-sm" aria-label="Навігація">
          <a routerLink="/hotels" [queryParams]="backParams()" class="hover:underline">Готелі</a> / {{ h.city }}
        </nav>
        <div class="mt-3 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 class="text-3xl sm:text-4xl">{{ h.name }}</h1>
            <p class="text-muted mt-2 flex items-center gap-1"><ht-icon name="map-marker" size="1rem" />{{ h.city }}, {{ h.address }}</p>
          </div>
          <div class="text-right">
            <p class="inline-flex items-center gap-1 text-xl font-bold" data-testid="hotel-score">
              @if (h.score !== null) {
                <ht-icon name="star-fill" size="1.1rem" />
              }
              {{ score() }}
            </p>
            <p class="text-muted text-sm">{{ h.reviewsCount ? reviewsText() : 'Ще немає відгуків' }}</p>
          </div>
        </div>

        <div class="mt-6">
          <ht-photo-gallery [photos]="h.photos" [alt]="h.name" />
        </div>

        <div class="mt-10 grid gap-10 lg:grid-cols-[2fr_1fr]">
          <section aria-labelledby="about-heading">
            <h2 id="about-heading" class="text-2xl">Про готель</h2>
            <p class="mt-3 leading-relaxed whitespace-pre-line">{{ h.description }}</p>
            <h3 class="mt-6 text-lg">Зручності</h3>
            <ul class="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
              @for (amenity of h.amenities; track amenity) {
                <li class="flex items-center gap-2 text-sm"><ht-icon name="check" size="1rem" />{{ amenityLabel(amenity) }}</li>
              }
            </ul>
          </section>
          <aside class="border-line h-fit border p-5 text-sm">
            <p class="flex justify-between">
              <span class="text-muted">Заїзд</span><span class="font-semibold">з {{ h.checkInTime }}</span>
            </p>
            <p class="mt-2 flex justify-between">
              <span class="text-muted">Виїзд</span><span class="font-semibold">до {{ h.checkOutTime }}</span>
            </p>
            @if (h.priceFrom) {
              <p class="mt-2 flex justify-between">
                <span class="text-muted">Ціна</span><span class="font-semibold">від {{ perNight(h.priceFrom) }}</span>
              </p>
            }
            <p class="text-muted mt-4 text-xs">Дати й час — за часовим поясом готелю ({{ h.timeZone }}).</p>
          </aside>
        </div>

        <section class="mt-12" aria-labelledby="rooms-heading" id="rooms">
          <h2 id="rooms-heading" class="text-2xl">Вільні номери</h2>
          <div class="border-line bg-mist mt-4 border p-3">
            <ht-stay-search
              [withRooms]="true"
              [withCategory]="true"
              [value]="stayValue()"
              [today]="h.today"
              layout="sm:grid-cols-2 lg:grid-cols-[1.6fr_1fr_1fr_1fr_auto]"
              label="Пошук вільних номерів"
              (searched)="applySearch($event)"
            />
          </div>
          <p class="text-muted mt-4 text-sm" aria-live="polite">{{ roomsSummary() }}</p>
          @if (roomList.error()) {
            <p class="border-danger text-danger mt-4 border p-4 text-sm" role="alert">
              Не вдалося знайти номери на ці дати. Перевірте дати й спробуйте ще раз.
            </p>
          }
          <div class="mt-4 grid gap-4" [class.opacity-60]="roomList.isLoading()">
            @for (room of roomList.value() ?? []; track room.id) {
              <ht-room-card [room]="room" (details)="openRoom(room)" />
            } @empty {
              @if (!roomList.isLoading() && !roomList.error()) {
                <div class="border-line border p-8 text-center">
                  <p class="font-semibold">На ці дати вільних номерів немає</p>
                  <p class="text-muted mt-1 text-sm">Спробуйте інші дати, менше гостей або іншу категорію.</p>
                </div>
              }
            }
          </div>
        </section>

        <section class="mt-14" aria-labelledby="reviews-heading">
          <h2 id="reviews-heading" class="text-2xl">Відгуки</h2>
          <ul class="mt-4 grid gap-4 md:grid-cols-2">
            @for (review of h.reviews; track review.id) {
              <li class="border-line border p-4">
                <div class="flex items-center justify-between">
                  <span class="font-semibold">{{ review.author }}</span>
                  @if (review.stars) {
                    <span
                      class="inline-flex items-center gap-1 text-sm font-bold"
                      [attr.aria-label]="'Оцінка ' + review.stars + ' з ' + ratingMax"
                    >
                      <ht-icon name="star-fill" size="0.9rem" />{{ review.stars }}
                    </span>
                  }
                </div>
                @if (review.comment) {
                  <p class="mt-2 text-sm leading-relaxed">{{ review.comment }}</p>
                }
                <p class="text-muted mt-2 text-xs">{{ when(review.createdAt) }}</p>
              </li>
            } @empty {
              <li class="text-muted text-sm">Відгуків ще немає. Гості залишають їх після виїзду.</li>
            }
          </ul>
        </section>
      </div>

      <p-dialog
        [visible]="!!selected()"
        (visibleChange)="!$event && closeRoom()"
        [modal]="true"
        [dismissableMask]="true"
        [header]="selected()?.name ?? ''"
        [style]="{ width: 'min(48rem, calc(100vw - 2rem))' }"
      >
        @if (selected(); as r) {
          <div data-testid="room-dialog">
            <ht-photo-gallery [photos]="r.photos" [alt]="r.name" />
            <div class="mt-4 grid gap-6 sm:grid-cols-[1fr_auto]">
              <div>
                <p class="text-muted text-xs font-semibold tracking-wide uppercase">{{ categoryLabel(r.category) }}</p>
                <p class="mt-2 text-sm">
                  до {{ guestsText(r.capacity) }}{{ r.area ? ' · ' + r.area + ' м²' : '' }}{{ r.beds ? ' · ' + r.beds : '' }}
                </p>
                @if (r.description) {
                  <p class="mt-3 text-sm leading-relaxed">{{ r.description }}</p>
                }
                @if (r.amenities.length) {
                  <ul class="mt-3 flex flex-wrap gap-1">
                    @for (amenity of r.amenities; track amenity) {
                      <li class="yc-chip">{{ amenity }}</li>
                    }
                  </ul>
                }
              </div>
              <div class="sm:text-right">
                <p class="text-xl font-bold">{{ perNight(r.pricePerNight) }}</p>
                @if (r.stayPrice !== null && r.nights !== null) {
                  <p class="text-muted text-sm">{{ money(r.stayPrice) }} за {{ nightsText(r.nights) }}</p>
                }
                @if (canBook()) {
                  <button type="button" class="yc-btn mt-4 w-full" (click)="startBooking(r)" data-testid="book-button">Забронювати</button>
                  @if (!hasDates()) {
                    <p class="text-muted mt-2 text-xs">Спершу виберіть дати проживання.</p>
                  }
                } @else {
                  <p class="text-muted mt-4 max-w-56 text-xs">Бронюють клієнти; рецепція оформлює бронювання на своїй сторінці.</p>
                }
              </div>
            </div>
          </div>
        }
      </p-dialog>

      <ht-book-dialog [hotel]="h" [room]="booking()" [stay]="stayChoice()" (booked)="booked($event)" (closed)="booking.set(null)" />
    }
  `,
})
export class HotelPage {
  private readonly catalog = inject(CatalogApi);
  private readonly router = inject(Router);
  private readonly session = inject(SessionStore);
  private readonly messages = inject(MessageService);
  private readonly config = inject(ProductConfigStore);
  protected readonly ratingMax = this.config.config.fields.ratingMax;

  readonly id = input.required({ transform: numberAttribute });
  readonly checkIn = input<string>();
  readonly checkOut = input<string>();
  readonly guests = input(1, { transform: (value: unknown) => optionalNumber(value) ?? 1 });
  readonly rooms = input(1, { transform: (value: unknown) => optionalNumber(value) ?? 1 });
  readonly category = input<string>();
  /** A room to open: set when a visitor comes back from signing in to book it. */
  readonly room = input(undefined, { transform: optionalNumber });
  readonly book = input<string>();

  protected readonly hotel = resource({ params: () => this.id(), loader: ({ params }) => this.catalog.hotel(params) });
  protected readonly roomQuery = computed(() => ({
    checkIn: this.checkIn(),
    checkOut: this.checkOut(),
    guests: this.guests(),
    rooms: this.rooms(),
    category: this.category(),
  }));
  protected readonly roomList = resource({
    params: () => ({ id: this.id(), ...this.roomQuery() }),
    loader: ({ params: { id, ...query } }) => this.catalog.rooms(id, query),
  });

  protected readonly selected = signal<Room | null>(null);
  protected readonly booking = signal<Room | null>(null);

  protected readonly hasDates = computed(() => !!this.checkIn() && !!this.checkOut());
  protected readonly canBook = computed(() => !this.session.user() || this.session.role() === 'customer');
  protected readonly stayValue = computed(() => this.roomQuery());
  protected readonly stayChoice = computed(() => ({
    checkIn: this.checkIn() ?? '',
    checkOut: this.checkOut() ?? '',
    guests: this.guests(),
  }));
  protected readonly backParams = computed(() => ({ checkIn: this.checkIn(), checkOut: this.checkOut(), guests: this.guests() }));
  protected readonly score = computed(() => formatScore(this.hotel.value()?.score ?? null));
  protected readonly reviewsText = computed(() => reviewsLabel(this.hotel.value()?.reviewsCount ?? 0));
  protected readonly roomsSummary = computed(() => {
    const checkIn = this.checkIn();
    const checkOut = this.checkOut();
    if (!checkIn || !checkOut) return 'Виберіть дати, щоб побачити вільні номери та ціну за все проживання.';
    return `${formatDate(checkIn)} – ${formatDate(checkOut)}, ${guestsLabel(this.guests())}`;
  });

  protected readonly perNight = perNight;
  protected readonly money = money;
  protected readonly guestsText = guestsLabel;
  protected readonly nightsText = nightsLabel;
  protected readonly when = formatInstant;
  protected amenityLabel(code: string): string {
    return this.config.amenityLabel(code);
  }
  protected categoryLabel(code: string): string {
    return this.config.categoryLabel(code);
  }

  constructor() {
    // Back from signing in: open the room the visitor wanted to book.
    effect(() => {
      const roomId = this.room();
      const found = this.roomList.value()?.find((room) => room.id === roomId);
      if (!roomId || !found) return;
      if (this.book() && this.session.role() === 'customer' && this.hasDates()) this.booking.set(found);
      else this.selected.set(found);
    });
  }

  protected applySearch(search: StaySearchValue): void {
    void this.router.navigate([], {
      queryParams: {
        checkIn: search.checkIn ?? null,
        checkOut: search.checkOut ?? null,
        guests: search.guests,
        rooms: search.rooms ?? null,
        category: search.category ?? null,
        room: null,
        book: null,
      },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }

  protected openRoom(room: Room): void {
    this.selected.set(room);
  }

  protected closeRoom(): void {
    this.selected.set(null);
    if (this.room())
      void this.router.navigate([], { queryParams: { room: null, book: null }, queryParamsHandling: 'merge', replaceUrl: true });
  }

  protected startBooking(room: Room): void {
    if (!this.hasDates()) {
      this.selected.set(null);
      document.getElementById('rooms')?.scrollIntoView({ behavior: 'smooth' });
      this.messages.add({ severity: 'info', summary: 'Виберіть дати', detail: 'Вкажіть дати заїзду й виїзду, щоб забронювати номер.' });
      return;
    }
    if (!this.session.user()) {
      // A visitor signs in or registers and comes back to the same hotel, dates and room.
      const returnUrl = this.router.serializeUrl(
        this.router.createUrlTree(['/hotels', this.id()], {
          queryParams: { ...this.roomQuery(), room: room.id, book: 1 },
        }),
      );
      void this.router.navigate(['/login'], { queryParams: { returnUrl } });
      return;
    }
    this.selected.set(null);
    this.booking.set(room);
  }

  protected booked(booking: Booking): void {
    this.booking.set(null);
    this.messages.add({
      severity: 'success',
      summary: 'Номер заброньовано',
      detail: `${booking.reference}: бронювання чекає підтвердження готелю.`,
      life: 6000,
    });
    void this.router.navigate(['/profile/bookings'], { fragment: `booking-${booking.id}` });
  }
}
