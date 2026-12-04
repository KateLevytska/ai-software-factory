import { ChangeDetectionStrategy, Component, computed, effect, inject, input, numberAttribute, resource, signal } from '@angular/core';
import { FormField, form, validate } from '@angular/forms/signals';
import { Router } from '@angular/router';
import { InputNumber } from 'primeng/inputnumber';
import { CatalogApi } from '../../core/api/catalog.api';
import type { HotelSort } from '../../core/api/models';
import { ProductConfigStore } from '../../core/config/product-config';
import { guestsLabel, nightsLabel, daysBetween, formatDateRange } from '../../core/format/format';
import { FieldError } from '../../shared/field-error';
import { HotelCard } from '../../shared/hotel-card';
import { Pager } from '../../shared/pager';
import { StaySearch, type StaySearchValue } from '../../shared/stay-search';

const SORTS: { value: HotelSort; label: string }[] = [
  { value: 'popularity', label: 'Спочатку популярні' },
  { value: 'price_asc', label: 'Спочатку дешевші' },
  { value: 'price_desc', label: 'Спочатку дорожчі' },
];

const optionalNumber = (value: unknown) => (value === undefined || value === null || value === '' ? undefined : numberAttribute(value));

/** Every hotel for every visitor: search, filters by price and amenities, sorting, pages. */
@Component({
  selector: 'ht-hotel-list-page',
  imports: [StaySearch, HotelCard, Pager, InputNumber, FormField, FieldError],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="border-line bg-mist border-b">
      <div class="yc-container py-8">
        <h1 class="text-3xl">Готелі</h1>
        <div class="mt-5">
          <ht-stay-search [withQuery]="true" [value]="searchValue()" (searched)="applySearch($event)" label="Пошук готелю" />
        </div>
      </div>
    </section>

    <div class="yc-container grid gap-8 py-8 lg:grid-cols-[16rem_1fr]">
      <aside aria-labelledby="filters-heading">
        <h2 id="filters-heading" class="text-lg">Фільтри</h2>
        <fieldset class="mt-4">
          <legend class="text-sm font-semibold">Ціна за ніч</legend>
          <div class="mt-2 grid gap-2">
            <p-inputnumber
              [formField]="priceForm.min"
              inputId="price-min"
              placeholder="Від, ₴ за ніч"
              ariaLabel="Мінімальна ціна за ніч"
              prefix="від "
              suffix=" ₴ за ніч"
              locale="uk-UA"
              [min]="0"
              [fluid]="true"
              inputStyleClass="yc-input"
              (onBlur)="applyPrice()"
              (keydown.enter)="applyPrice()"
            />
            <p-inputnumber
              [formField]="priceForm.max"
              inputId="price-max"
              placeholder="До, ₴ за ніч"
              ariaLabel="Максимальна ціна за ніч"
              prefix="до "
              suffix=" ₴ за ніч"
              locale="uk-UA"
              [min]="0"
              [fluid]="true"
              inputStyleClass="yc-input"
              (onBlur)="applyPrice()"
              (keydown.enter)="applyPrice()"
            />
            <ht-field-error [field]="priceForm.max" errorId="price-max-error" />
          </div>
        </fieldset>
        <fieldset class="mt-6">
          <legend class="text-sm font-semibold">Зручності</legend>
          <ul class="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 lg:grid-cols-1">
            @for (amenity of config.catalog.amenities; track amenity.code) {
              <li>
                <label class="flex cursor-pointer items-center gap-2 py-1 text-sm">
                  <input
                    type="checkbox"
                    class="accent-ink h-4 w-4"
                    [checked]="selectedAmenities().includes(amenity.code)"
                    (change)="toggleAmenity(amenity.code)"
                  />
                  {{ amenity.label }}
                </label>
              </li>
            }
          </ul>
        </fieldset>
        @if (hasFilters()) {
          <button type="button" class="yc-btn-ghost mt-4 px-0" (click)="clearFilters()">Скинути фільтри</button>
        }
      </aside>

      <section aria-labelledby="results-heading">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <h2 id="results-heading" class="text-muted text-sm" aria-live="polite">
            @if (hotels.value(); as result) {
              Знайдено: {{ result.total }}{{ stayText() ? ' · ' + stayText() : '' }}
            } @else {
              Шукаємо…
            }
          </h2>
          <select class="yc-input w-auto" aria-label="Сортування" (change)="applySort($event)">
            @for (option of sorts; track option.value) {
              <option [value]="option.value" [selected]="option.value === (sort() ?? 'popularity')">{{ option.label }}</option>
            }
          </select>
        </div>

        @if (hotels.error()) {
          <p class="border-danger text-danger mt-6 border p-4 text-sm" role="alert">
            Не вдалося завантажити готелі. Перевірте дати й спробуйте ще раз.
          </p>
        }
        <div class="mt-6 grid gap-6 sm:grid-cols-2 xl:grid-cols-3" [class.opacity-60]="hotels.isLoading()">
          @for (hotel of hotels.value()?.items ?? []; track hotel.id; let index = $index) {
            <ht-hotel-card [hotel]="hotel" [stay]="stayParams()" [priority]="index < 3" />
          } @empty {
            @if (!hotels.isLoading() && !hotels.error()) {
              <div class="border-line col-span-full border p-10 text-center">
                <p class="font-semibold">Немає готелів за цими умовами</p>
                <p class="text-muted mt-1 text-sm">Змініть дати, кількість гостей або фільтри.</p>
              </div>
            }
          }
        </div>
        @if (hotels.value(); as result) {
          <ht-pager [page]="result.page" [total]="result.total" [pageSize]="result.pageSize" (go)="goToPage($event)" />
        }
      </section>
    </div>
  `,
})
export class HotelListPage {
  private readonly router = inject(Router);
  private readonly catalog = inject(CatalogApi);
  protected readonly config = inject(ProductConfigStore).config;
  protected readonly sorts = SORTS;

  // The state of the list lives in the address, so a link keeps it.
  readonly q = input<string>();
  readonly checkIn = input<string>();
  readonly checkOut = input<string>();
  readonly guests = input(1, { transform: (value: unknown) => optionalNumber(value) ?? 1 });
  readonly priceMin = input(undefined, { transform: optionalNumber });
  readonly priceMax = input(undefined, { transform: optionalNumber });
  readonly amenities = input<string>();
  readonly sort = input<HotelSort>();
  readonly page = input(1, { transform: (value: unknown) => optionalNumber(value) ?? 1 });

  protected readonly selectedAmenities = computed(() => (this.amenities() ?? '').split(',').filter(Boolean));
  protected readonly searchValue = computed(() => ({
    q: this.q(),
    checkIn: this.checkIn(),
    checkOut: this.checkOut(),
    guests: this.guests(),
  }));
  protected readonly stayParams = computed(() => ({ checkIn: this.checkIn(), checkOut: this.checkOut(), guests: this.guests() }));
  protected readonly stayText = computed(() => {
    const checkIn = this.checkIn();
    const checkOut = this.checkOut();
    const guests = guestsLabel(this.guests());
    if (!checkIn || !checkOut) return guests;
    return `${formatDateRange(checkIn, checkOut)}, ${nightsLabel(daysBetween(checkIn, checkOut))}, ${guests}`;
  });
  protected readonly hasFilters = computed(
    () => this.priceMin() !== undefined || this.priceMax() !== undefined || this.selectedAmenities().length > 0,
  );

  protected readonly hotels = resource({
    params: () => ({
      q: this.q(),
      checkIn: this.checkIn(),
      checkOut: this.checkOut(),
      guests: this.guests(),
      priceMin: this.priceMin(),
      priceMax: this.priceMax(),
      amenities: this.selectedAmenities(),
      sort: this.sort(),
      page: this.page(),
    }),
    loader: ({ params }) => this.catalog.hotels(params),
  });

  private readonly priceModel = signal<{ min: number | null; max: number | null }>({ min: null, max: null });
  protected readonly priceForm = form(this.priceModel, (path) => {
    validate(path.max, ({ value, valueOf }) => {
      const min = valueOf(path.min);
      return value() !== null && min !== null && value()! < min
        ? { kind: 'range', message: 'Максимальна ціна має бути не меншою за мінімальну' }
        : undefined;
    });
  });

  constructor() {
    effect(() => this.priceModel.set({ min: this.priceMin() ?? null, max: this.priceMax() ?? null }));
  }

  private update(params: Record<string, string | number | undefined | null>, resetPage = true): void {
    void this.router.navigate([], {
      queryParams: { ...params, ...(resetPage ? { page: null } : {}) },
      queryParamsHandling: 'merge',
    });
  }

  protected applySearch(search: StaySearchValue): void {
    this.update({ q: search.q ?? null, checkIn: search.checkIn ?? null, checkOut: search.checkOut ?? null, guests: search.guests });
  }

  protected applyPrice(): void {
    this.priceForm.max().markAsTouched();
    if (this.priceForm().invalid()) return;
    const { min, max } = this.priceModel();
    if (min === (this.priceMin() ?? null) && max === (this.priceMax() ?? null)) return;
    this.update({ priceMin: min, priceMax: max });
  }

  protected toggleAmenity(code: string): void {
    const selected = this.selectedAmenities();
    const next = selected.includes(code) ? selected.filter((item) => item !== code) : [...selected, code];
    this.update({ amenities: next.join(',') || null });
  }

  protected applySort(event: Event): void {
    this.update({ sort: (event.target as HTMLSelectElement).value });
  }

  protected clearFilters(): void {
    this.update({ priceMin: null, priceMax: null, amenities: null });
  }

  protected goToPage(page: number): void {
    this.update({ page }, false);
    window.scrollTo({ top: 0 });
  }
}
