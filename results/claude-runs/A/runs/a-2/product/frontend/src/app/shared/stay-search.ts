import { ChangeDetectionStrategy, Component, computed, effect, inject, input, output, signal } from '@angular/core';
import { FormField, form, submit, validate } from '@angular/forms/signals';
import { DatePicker } from 'primeng/datepicker';
import { ProductConfigStore } from '../core/config/product-config';
import { addDays, daysBetween, fromIsoDate, guestsLabel, localToday, roomsLabel, toIsoDate } from '../core/format/format';
import { FieldError } from './field-error';
import { Icon } from './icon';

/** What a stay search asks: a place, dates, guests, and on a hotel's page the rooms and category. */
export interface StaySearchValue {
  q?: string;
  checkIn?: string;
  checkOut?: string;
  guests: number;
  rooms?: number;
  category?: string;
}

interface Model {
  q: string;
  dates: Date[] | null;
  guests: string;
  rooms: string;
  category: string;
}

/** The search bar of stays; every number shows its unit in words («2 гості»). */
@Component({
  selector: 'ht-stay-search',
  imports: [FormField, DatePicker, FieldError, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form
      class="grid gap-2"
      [class]="layout()"
      novalidate
      role="search"
      [attr.aria-label]="label()"
      (submit)="send($event)"
      data-testid="stay-search"
    >
      @if (withQuery()) {
        <div class="relative">
          <input class="yc-input pl-9" [id]="id + '-q'" placeholder="Місто або готель" aria-label="Місто або готель" [formField]="form.q" />
          <ht-icon name="map-marker" size="1rem" class="text-muted pointer-events-none absolute top-3.5 left-3" />
        </div>
      }
      <div>
        <p-datepicker
          [formField]="form.dates"
          selectionMode="range"
          [readonlyInput]="true"
          dateFormat="d M yy"
          placeholder="Заїзд — виїзд"
          ariaLabel="Дати проживання: заїзд і виїзд"
          [inputId]="id + '-dates'"
          [minDate]="minDate()"
          [maxDate]="maxDate()"
          [numberOfMonths]="1"
          [showIcon]="true"
          iconDisplay="input"
          [showButtonBar]="true"
          appendTo="body"
          [fluid]="true"
          class="block w-full"
          inputStyleClass="yc-input"
        />
        <ht-field-error [field]="form.dates" [errorId]="id + '-dates-error'" />
      </div>
      <select class="yc-input" [id]="id + '-guests'" aria-label="Кількість гостей" [formField]="form.guests">
        @for (count of guestOptions(); track count) {
          <option [value]="count">{{ guestsText(count) }}</option>
        }
      </select>
      @if (withRooms()) {
        <select class="yc-input" [id]="id + '-rooms'" aria-label="Кількість номерів" [formField]="form.rooms">
          @for (count of roomOptions; track count) {
            <option [value]="count">{{ roomsText(count) }}</option>
          }
        </select>
      }
      @if (withCategory()) {
        <select class="yc-input" [id]="id + '-category'" aria-label="Категорія номера" [formField]="form.category">
          <option value="">Усі категорії</option>
          @for (category of config.catalog.roomCategories; track category.code) {
            <option [value]="category.code">{{ category.label }}</option>
          }
        </select>
      }
      <button type="submit" class="yc-btn">{{ action() }}</button>
    </form>
  `,
})
export class StaySearch {
  protected readonly config = inject(ProductConfigStore).config;
  protected readonly id = `search-${Math.random().toString(36).slice(2, 8)}`;

  readonly value = input<Partial<StaySearchValue>>({});
  readonly withQuery = input(false);
  readonly withRooms = input(false);
  readonly withCategory = input(false);
  readonly action = input('Знайти');
  readonly label = input('Пошук номерів');
  readonly layout = input('sm:grid-cols-2 lg:grid-cols-[1.4fr_1.4fr_1fr_auto]');
  /** The hotel's today; the viewer's today when the search spans hotels. */
  readonly today = input<string>(localToday());
  readonly searched = output<StaySearchValue>();

  protected readonly guestOptions = computed(() => Array.from({ length: this.config.domain.stay.maxGuestsPerRoom }, (_, i) => i + 1));
  protected readonly roomOptions = [1, 2, 3, 4, 5];
  protected readonly guestsText = guestsLabel;
  protected readonly roomsText = roomsLabel;
  protected readonly minDate = computed(() => fromIsoDate(this.today()));
  protected readonly maxDate = computed(() =>
    fromIsoDate(addDays(this.today(), this.config.domain.stay.windowDays + this.config.domain.stay.maxNights)),
  );

  private readonly model = signal<Model>({ q: '', dates: null, guests: '1', rooms: '1', category: '' });
  protected readonly form = form(this.model, (path) => {
    validate(path.dates, ({ value }) => {
      const dates = value();
      if (!dates?.length) return undefined;
      const [start, end] = dates;
      if (!start || !end) return { kind: 'range', message: 'Виберіть дату виїзду: другу дату в календарі' };
      const nights = daysBetween(toIsoDate(start), toIsoDate(end));
      const { maxNights, windowDays } = this.config.domain.stay;
      if (nights < 1) return { kind: 'range', message: 'Дата виїзду має бути пізніше дати заїзду' };
      if (nights > maxNights)
        return { kind: 'range', message: `Проживання триває не більше ${maxNights} ночей. Виберіть ранішу дату виїзду` };
      if (toIsoDate(start) < this.today())
        return { kind: 'range', message: 'Дата заїзду вже минула. Виберіть сьогоднішню або пізнішу дату' };
      if (toIsoDate(start) > addDays(this.today(), windowDays)) {
        return { kind: 'range', message: `Бронювання відкрите на ${windowDays} днів наперед. Виберіть ранішу дату` };
      }
      return undefined;
    });
  });

  constructor() {
    effect(() => {
      const value = this.value();
      this.model.set({
        q: value.q ?? '',
        dates: value.checkIn && value.checkOut ? [fromIsoDate(value.checkIn), fromIsoDate(value.checkOut)] : null,
        guests: String(value.guests ?? 1),
        rooms: String(value.rooms ?? 1),
        category: value.category ?? '',
      });
    });
  }

  protected async send(event: Event): Promise<void> {
    event.preventDefault();
    await submit(this.form, async () => {
      const { q, dates, guests, rooms, category } = this.model();
      const [start, end] = dates ?? [];
      this.searched.emit({
        q: q.trim() || undefined,
        checkIn: start && end ? toIsoDate(start) : undefined,
        checkOut: start && end ? toIsoDate(end) : undefined,
        guests: Number(guests),
        rooms: this.withRooms() ? Number(rooms) : undefined,
        category: category || undefined,
      });
      return undefined;
    });
  }
}
