import { ChangeDetectionStrategy, Component, computed, effect, inject, input, output, signal } from '@angular/core';
import { FormField, form, maxLength, min, required, submit } from '@angular/forms/signals';
import { Dialog } from 'primeng/dialog';
import { InputNumber } from 'primeng/inputnumber';
import { fieldErrors, toProblem } from '../../core/api/api-error';
import { AdminApi } from '../../core/api/admin.api';
import type { Room } from '../../core/api/models';
import { ProductConfigStore } from '../../core/config/product-config';
import { guestsLabel } from '../../core/format/format';
import { FieldError } from '../../shared/field-error';

interface RoomModel {
  number: string;
  name: string;
  category: string;
  capacity: string;
  pricePerNight: number | null;
  area: number | null;
  beds: string;
  description: string;
  amenities: string;
  active: boolean;
}

/** Adds or edits a room of a hotel. */
@Component({
  selector: 'ht-room-dialog',
  imports: [Dialog, FormField, FieldError, InputNumber],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <p-dialog
      [visible]="open()"
      (visibleChange)="!$event && closed.emit()"
      [modal]="true"
      [header]="room() ? 'Номер ' + room()!.number : 'Новий номер'"
      [style]="{ width: 'min(36rem, calc(100vw - 2rem))' }"
    >
      @if (open()) {
        <form class="space-y-3" novalidate (submit)="send($event)" data-testid="room-form">
          <div class="grid gap-3 sm:grid-cols-[8rem_1fr]">
            <div>
              <input
                id="room-number"
                class="yc-input"
                placeholder="Номер (напр. 101)"
                aria-label="Номер кімнати"
                [formField]="form.number"
                aria-describedby="room-number-error"
              />
              <ht-field-error [field]="form.number" errorId="room-number-error" />
            </div>
            <div>
              <input
                id="room-name"
                class="yc-input"
                placeholder="Назва номера"
                aria-label="Назва номера"
                [formField]="form.name"
                aria-describedby="room-name-error"
              />
              <ht-field-error [field]="form.name" errorId="room-name-error" />
            </div>
          </div>
          <div class="grid gap-3 sm:grid-cols-2">
            <select class="yc-input" id="room-category" aria-label="Категорія" [formField]="form.category">
              @for (category of config.catalog.roomCategories; track category.code) {
                <option [value]="category.code">{{ category.label }}</option>
              }
            </select>
            <select class="yc-input" id="room-capacity" aria-label="Місткість" [formField]="form.capacity">
              @for (count of capacities; track count) {
                <option [value]="count">до {{ guestsText(count) }}</option>
              }
            </select>
          </div>
          <div class="grid gap-3 sm:grid-cols-2">
            <div>
              <p-inputnumber
                [formField]="form.pricePerNight"
                inputId="room-price"
                placeholder="Ціна, ₴ за ніч"
                ariaLabel="Ціна за ніч"
                suffix=" ₴ за ніч"
                locale="uk-UA"
                [min]="1"
                [fluid]="true"
                inputStyleClass="yc-input"
              />
              <ht-field-error [field]="form.pricePerNight" errorId="room-price-error" />
            </div>
            <p-inputnumber
              [formField]="form.area"
              inputId="room-area"
              placeholder="Площа, м²"
              ariaLabel="Площа"
              suffix=" м²"
              locale="uk-UA"
              [min]="1"
              [fluid]="true"
              inputStyleClass="yc-input"
            />
          </div>
          <input
            id="room-beds"
            class="yc-input"
            placeholder="Ліжка (напр. 1 двоспальне ліжко)"
            aria-label="Ліжка"
            [formField]="form.beds"
          />
          <textarea
            id="room-description"
            class="yc-input min-h-20"
            placeholder="Опис номера"
            aria-label="Опис номера"
            [formField]="form.description"
          ></textarea>
          <input
            id="room-amenities"
            class="yc-input"
            placeholder="Зручності номера через кому"
            aria-label="Зручності номера"
            [formField]="form.amenities"
          />
          <label class="flex items-center gap-2 text-sm"
            ><input type="checkbox" class="accent-ink h-4 w-4" [formField]="form.active" />Номер доступний для бронювання</label
          >
          @if (problem()) {
            <p class="border-danger text-danger border px-3 py-2 text-sm" role="alert">{{ problem() }}</p>
          }
          <div class="flex justify-end gap-2">
            <button type="button" class="yc-btn-outline" (click)="closed.emit()">Скасувати</button>
            <button type="submit" class="yc-btn" [disabled]="form().submitting()">Зберегти</button>
          </div>
        </form>
      }
    </p-dialog>
  `,
})
export class RoomDialog {
  private readonly api = inject(AdminApi);
  protected readonly config = inject(ProductConfigStore).config;
  readonly open = input(false);
  readonly hotelId = input.required<number>();
  readonly room = input<Room | null>(null);
  readonly saved = output<Room>();
  readonly closed = output<void>();

  protected readonly capacities = Array.from({ length: this.config.domain.stay.maxGuestsPerRoom }, (_, i) => i + 1);
  protected readonly guestsText = guestsLabel;
  protected readonly problem = signal('');
  private readonly empty = computed<RoomModel>(() => ({
    number: '',
    name: '',
    category: this.config.catalog.roomCategories[0]?.code ?? '',
    capacity: '2',
    pricePerNight: null,
    area: null,
    beds: '',
    description: '',
    amenities: '',
    active: true,
  }));
  private readonly model = signal<RoomModel>(this.empty());
  protected readonly form = form(this.model, (path) => {
    required(path.number, { message: 'Введіть номер кімнати' });
    maxLength(path.number, 20, { message: 'Номер має містити не більше 20 символів' });
    required(path.name, { message: 'Введіть назву номера' });
    required(path.pricePerNight, { message: 'Вкажіть ціну за ніч' });
    min(path.pricePerNight, 1, { message: 'Ціна має бути більшою за нуль' });
  });

  constructor() {
    effect(() => {
      if (!this.open()) return;
      const room = this.room();
      this.problem.set('');
      this.model.set(
        room
          ? {
              number: room.number,
              name: room.name,
              category: room.category,
              capacity: String(room.capacity),
              pricePerNight: room.pricePerNight,
              area: room.area,
              beds: room.beds,
              description: room.description,
              amenities: room.amenities.join(', '),
              active: room.active,
            }
          : this.empty(),
      );
      this.form().reset();
    });
  }

  protected async send(event: Event): Promise<void> {
    event.preventDefault();
    this.problem.set('');
    await submit(this.form, async () => {
      const value = this.model();
      const input = {
        number: value.number.trim(),
        name: value.name.trim(),
        category: value.category,
        capacity: Number(value.capacity),
        pricePerNight: value.pricePerNight ?? 0,
        area: value.area,
        beds: value.beds.trim(),
        description: value.description.trim(),
        amenities: value.amenities
          .split(',')
          .map((item) => item.trim())
          .filter(Boolean),
        active: value.active,
      };
      try {
        const room = this.room();
        this.saved.emit(room ? await this.api.updateRoom(room.id, input) : await this.api.createRoom(this.hotelId(), input));
        return undefined;
      } catch (error) {
        const problem = toProblem(error);
        const errors = fieldErrors(problem, {
          number: this.form.number,
          name: this.form.name,
          pricePerNight: this.form.pricePerNight,
        });
        if (!errors.length) this.problem.set(Object.values(problem.fields)[0] ?? problem.message);
        return errors;
      }
    });
  }
}
