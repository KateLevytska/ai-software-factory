import { ChangeDetectionStrategy, Component, computed, effect, inject, resource, signal } from '@angular/core';
import { FormField, form, required, submit } from '@angular/forms/signals';
import { RouterLink } from '@angular/router';
import { MessageService } from 'primeng/api';
import { fieldErrors, toProblem } from '../../core/api/api-error';
import { AdminApi, type HotelInput } from '../../core/api/admin.api';
import { apiFile } from '../../core/api/api.interceptor';
import type { AdminHotel, Room } from '../../core/api/models';
import { ProductConfigStore } from '../../core/config/product-config';
import { guestsLabel, perNight } from '../../core/format/format';
import { FieldError } from '../../shared/field-error';
import { Icon } from '../../shared/icon';
import { AdminHeader } from './admin-header';
import { RoomDialog } from './room-dialog';

const EMPTY: HotelInput = {
  name: '',
  city: '',
  address: '',
  timeZone: 'Europe/Kyiv',
  description: '',
  amenities: [],
  checkInTime: '14:00',
  checkOutTime: '12:00',
};

// Browsers may list Kyiv under its old name only; the product's hotels use the current one.
const TIME_ZONES: string[] = [
  ...new Set(['Europe/Kyiv', ...(typeof Intl.supportedValuesOf === 'function' ? Intl.supportedValuesOf('timeZone') : [])]),
].filter((zone) => zone !== 'Europe/Kiev');

/** Hotels, their photos and rooms. */
@Component({
  selector: 'ht-admin-hotels-page',
  imports: [AdminHeader, FormField, FieldError, Icon, RoomDialog, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ht-admin-header heading="Готелі та номери">
      <button type="button" class="yc-btn" (click)="select(null)">Новий готель</button>
    </ht-admin-header>

    <div class="yc-container grid gap-8 py-8 lg:grid-cols-[18rem_1fr]">
      <nav aria-label="Готелі">
        <ul class="border-line border">
          @for (hotel of hotels.value() ?? []; track hotel.id) {
            <li>
              <button
                type="button"
                class="border-line hover:bg-mist block w-full border-b px-4 py-3 text-left last:border-b-0"
                [class.bg-ink]="selectedId() === hotel.id"
                [class.text-paper]="selectedId() === hotel.id"
                [class.hover:bg-mist]="selectedId() !== hotel.id"
                (click)="select(hotel)"
              >
                <span class="block font-semibold">{{ hotel.name }}</span>
                <span class="block text-xs opacity-75">{{ hotel.city }} · номерів: {{ hotel.roomsCount }}</span>
              </button>
            </li>
          } @empty {
            <li class="text-muted p-4 text-sm">{{ hotels.isLoading() ? 'Завантажуємо…' : 'Готелів ще немає' }}</li>
          }
        </ul>
      </nav>

      <div class="space-y-10">
        <section aria-labelledby="hotel-form-heading">
          <div class="flex items-center justify-between gap-3">
            <h2 id="hotel-form-heading" class="text-xl">{{ selected() ? selected()!.name : 'Новий готель' }}</h2>
            @if (selected(); as h) {
              <a [routerLink]="['/hotels', h.id]" class="yc-link text-sm">Сторінка готелю</a>
            }
          </div>
          <form class="mt-4 space-y-3" novalidate (submit)="save($event)" data-testid="hotel-form">
            <div class="grid gap-3 sm:grid-cols-2">
              <div>
                <input
                  id="hotel-name"
                  class="yc-input"
                  placeholder="Назва готелю"
                  aria-label="Назва готелю"
                  [formField]="form.name"
                  aria-describedby="hotel-name-error"
                />
                <ht-field-error [field]="form.name" errorId="hotel-name-error" />
              </div>
              <div>
                <input
                  id="hotel-city"
                  class="yc-input"
                  placeholder="Місто"
                  aria-label="Місто"
                  [formField]="form.city"
                  aria-describedby="hotel-city-error"
                />
                <ht-field-error [field]="form.city" errorId="hotel-city-error" />
              </div>
            </div>
            <div>
              <input
                id="hotel-address"
                class="yc-input"
                placeholder="Адреса"
                aria-label="Адреса"
                [formField]="form.address"
                aria-describedby="hotel-address-error"
              />
              <ht-field-error [field]="form.address" errorId="hotel-address-error" />
            </div>
            <div class="grid gap-3 sm:grid-cols-3">
              <select class="yc-input" id="hotel-zone" aria-label="Часовий пояс готелю" [formField]="form.timeZone">
                @for (zone of timeZones; track zone) {
                  <option [value]="zone">{{ zone }}</option>
                }
              </select>
              <label class="flex items-center gap-2 text-sm whitespace-nowrap"
                >Заїзд з <input type="time" class="yc-input" aria-label="Час заїзду" [formField]="form.checkInTime"
              /></label>
              <label class="flex items-center gap-2 text-sm whitespace-nowrap"
                >Виїзд до <input type="time" class="yc-input" aria-label="Час виїзду" [formField]="form.checkOutTime"
              /></label>
            </div>
            <textarea
              id="hotel-description"
              class="yc-input min-h-28"
              placeholder="Про готель"
              aria-label="Про готель"
              [formField]="form.description"
            ></textarea>
            <fieldset>
              <legend class="text-sm font-semibold">Зручності</legend>
              <div class="mt-2 grid grid-cols-2 gap-1 sm:grid-cols-3">
                @for (amenity of config.catalog.amenities; track amenity.code) {
                  <label class="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      class="accent-ink h-4 w-4"
                      [checked]="model().amenities.includes(amenity.code)"
                      (change)="toggleAmenity(amenity.code)"
                    />
                    {{ amenity.label }}
                  </label>
                }
              </div>
            </fieldset>
            <button type="submit" class="yc-btn" [disabled]="form().submitting()">
              {{ selected() ? 'Зберегти готель' : 'Створити готель' }}
            </button>
          </form>
        </section>

        @if (selected(); as h) {
          <section aria-labelledby="photos-heading">
            <div class="flex items-center justify-between">
              <h2 id="photos-heading" class="text-xl">Фото готелю</h2>
              <label class="yc-btn-outline yc-btn-sm cursor-pointer">
                Додати фото
                <input type="file" class="sr-only" accept="image/jpeg,image/png,image/webp" (change)="uploadHotelPhoto($event, h)" />
              </label>
            </div>
            <ul class="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
              @for (photo of h.photos; track photo.id) {
                <li class="bg-mist relative aspect-[4/3]">
                  <img [src]="file(photo.url)" alt="" class="h-full w-full object-cover" />
                  <button
                    type="button"
                    class="yc-btn yc-btn-sm absolute top-1 right-1 px-2"
                    aria-label="Видалити фото"
                    (click)="deletePhoto(photo.id)"
                  >
                    <ht-icon name="times" size="0.9rem" />
                  </button>
                </li>
              } @empty {
                <li class="text-muted col-span-full text-sm">Фото ще немає.</li>
              }
            </ul>
          </section>

          <section aria-labelledby="rooms-admin-heading">
            <div class="flex items-center justify-between">
              <h2 id="rooms-admin-heading" class="text-xl">Номери</h2>
              <button type="button" class="yc-btn-outline yc-btn-sm" (click)="editRoom(null)">Додати номер</button>
            </div>
            <div class="border-line mt-4 overflow-x-auto border">
              <table class="w-full text-left text-sm" data-testid="rooms-table">
                <thead class="bg-mist text-muted text-xs">
                  <tr>
                    <th class="px-3 py-2 font-semibold">Номер</th>
                    <th class="px-3 py-2 font-semibold">Категорія</th>
                    <th class="px-3 py-2 font-semibold">Місткість</th>
                    <th class="px-3 py-2 font-semibold">Ціна</th>
                    <th class="px-3 py-2 font-semibold">Фото</th>
                    <th class="px-3 py-2"><span class="sr-only">Дії</span></th>
                  </tr>
                </thead>
                <tbody>
                  @for (room of rooms.value() ?? []; track room.id) {
                    <tr class="border-line border-t" [class.text-muted]="!room.active">
                      <td class="px-3 py-2">
                        <span class="font-semibold">№ {{ room.number }}</span> · {{ room.name }}{{ room.active ? '' : ' (закритий)' }}
                      </td>
                      <td class="px-3 py-2">{{ categoryLabel(room.category) }}</td>
                      <td class="px-3 py-2 whitespace-nowrap">до {{ guests(room.capacity) }}</td>
                      <td class="px-3 py-2 whitespace-nowrap">{{ price(room.pricePerNight) }}</td>
                      <td class="px-3 py-2">{{ room.photos.length }}</td>
                      <td class="px-3 py-2">
                        <div class="flex justify-end gap-1">
                          <label class="yc-btn-ghost yc-btn-sm cursor-pointer whitespace-nowrap">
                            + фото
                            <input
                              type="file"
                              class="sr-only"
                              accept="image/jpeg,image/png,image/webp"
                              (change)="uploadRoomPhoto($event, room)"
                            />
                          </label>
                          <button type="button" class="yc-btn-outline yc-btn-sm" (click)="editRoom(room)">Змінити</button>
                        </div>
                      </td>
                    </tr>
                  } @empty {
                    <tr>
                      <td colspan="6" class="text-muted px-3 py-6 text-center">Номерів ще немає</td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          </section>
          <ht-room-dialog
            [open]="roomDialog()"
            [hotelId]="h.id"
            [room]="editingRoom()"
            (saved)="roomSaved()"
            (closed)="roomDialog.set(false)"
          />
        }
      </div>
    </div>
  `,
})
export class AdminHotelsPage {
  private readonly api = inject(AdminApi);
  private readonly messages = inject(MessageService);
  private readonly store = inject(ProductConfigStore);
  protected readonly config = this.store.config;
  protected readonly timeZones = TIME_ZONES;
  protected readonly file = apiFile;
  protected readonly guests = guestsLabel;
  protected readonly price = perNight;

  protected readonly hotels = resource({ loader: () => this.api.hotels() });
  protected readonly selectedId = signal<number | null>(null);
  protected readonly selected = computed(() => this.hotels.value()?.find((hotel) => hotel.id === this.selectedId()) ?? null);
  protected readonly rooms = resource({
    params: () => this.selectedId() ?? undefined,
    loader: ({ params }) => this.api.rooms(params),
  });
  protected readonly roomDialog = signal(false);
  protected readonly editingRoom = signal<Room | null>(null);

  protected readonly model = signal<HotelInput>(EMPTY);
  protected readonly form = form(this.model, (path) => {
    required(path.name, { message: 'Введіть назву готелю' });
    required(path.city, { message: 'Введіть місто' });
    required(path.address, { message: 'Введіть адресу' });
  });

  constructor() {
    effect(() => {
      const hotel = this.selected();
      this.model.set(
        hotel
          ? {
              name: hotel.name,
              city: hotel.city,
              address: hotel.address,
              timeZone: hotel.timeZone,
              description: hotel.description,
              amenities: [...hotel.amenities],
              checkInTime: hotel.checkInTime,
              checkOutTime: hotel.checkOutTime,
            }
          : EMPTY,
      );
      this.form().reset();
    });
  }

  protected categoryLabel(code: string): string {
    return this.store.categoryLabel(code);
  }

  protected select(hotel: AdminHotel | null): void {
    this.selectedId.set(hotel?.id ?? null);
  }

  protected toggleAmenity(code: string): void {
    this.model.update((model) => ({
      ...model,
      amenities: model.amenities.includes(code) ? model.amenities.filter((item) => item !== code) : [...model.amenities, code],
    }));
  }

  protected async save(event: Event): Promise<void> {
    event.preventDefault();
    await submit(this.form, async () => {
      const value = this.model();
      const input = {
        ...value,
        name: value.name.trim(),
        city: value.city.trim(),
        address: value.address.trim(),
        description: value.description.trim(),
      };
      try {
        const current = this.selected();
        const hotel = current ? await this.api.updateHotel(current.id, input) : await this.api.createHotel(input);
        this.messages.add({ severity: 'success', summary: current ? 'Готель збережено' : 'Готель створено', detail: hotel.name });
        this.hotels.reload();
        this.selectedId.set(hotel.id);
        return undefined;
      } catch (error) {
        const problem = toProblem(error);
        const errors = fieldErrors(problem, {
          name: this.form.name,
          city: this.form.city,
          address: this.form.address,
          timeZone: this.form.timeZone,
        });
        if (!errors.length) this.messages.add({ severity: 'error', summary: 'Не вдалося зберегти', detail: problem.message });
        return errors;
      }
    });
  }

  private pickImage(event: Event): File | null {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0] ?? null;
    input.value = '';
    if (file && file.size > this.config.accounts.photoMaxBytes) {
      this.messages.add({
        severity: 'error',
        summary: 'Файл завеликий',
        detail: `Виберіть фото до ${Math.round(this.config.accounts.photoMaxBytes / 1048576)} МБ.`,
      });
      return null;
    }
    return file;
  }

  private async upload(action: () => Promise<unknown>): Promise<void> {
    try {
      await action();
      this.messages.add({ severity: 'success', summary: 'Фото додано' });
    } catch (error) {
      const problem = toProblem(error);
      this.messages.add({ severity: 'error', summary: 'Не вдалося додати фото', detail: problem.fields['photo'] ?? problem.message });
    }
  }

  protected async uploadHotelPhoto(event: Event, hotel: AdminHotel): Promise<void> {
    const file = this.pickImage(event);
    if (!file) return;
    await this.upload(() => this.api.addHotelPhoto(hotel.id, file));
    this.hotels.reload();
  }

  protected async uploadRoomPhoto(event: Event, room: Room): Promise<void> {
    const file = this.pickImage(event);
    if (!file) return;
    await this.upload(() => this.api.addRoomPhoto(room.id, file));
    this.rooms.reload();
  }

  protected async deletePhoto(photoId: number): Promise<void> {
    await this.api.deletePhoto(photoId);
    this.hotels.reload();
  }

  protected editRoom(room: Room | null): void {
    this.editingRoom.set(room);
    this.roomDialog.set(true);
  }

  protected roomSaved(): void {
    this.roomDialog.set(false);
    this.messages.add({ severity: 'success', summary: 'Номер збережено' });
    this.rooms.reload();
    this.hotels.reload();
  }
}
