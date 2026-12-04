import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { Dialog } from 'primeng/dialog';
import type { Photo } from '../core/api/models';
import { apiFile } from '../core/api/api.interceptor';
import { Icon } from './icon';

/** Photos: a large one with thumbnails; any opens full size with previous and next. */
@Component({
  selector: 'ht-photo-gallery',
  imports: [Dialog, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (urls().length) {
      <div class="grid gap-2 sm:h-[28rem]" [class]="urls().length > 1 ? 'sm:grid-cols-[2fr_1fr]' : ''">
        <button
          type="button"
          class="bg-mist relative block aspect-[16/10] overflow-hidden sm:aspect-auto sm:h-full"
          (click)="open(0)"
          [attr.aria-label]="'Відкрити фото 1 з ' + urls().length"
        >
          <img [src]="urls()[0]" [alt]="alt()" class="h-full w-full object-cover" />
          <span class="yc-blur bg-paper/90 absolute right-3 bottom-3 inline-flex items-center gap-1 px-2 py-1 text-xs font-semibold">
            <ht-icon name="images" size="0.9rem" />{{ urls().length }} фото
          </span>
        </button>
        @if (urls().length > 1) {
          <div class="hidden min-h-0 grid-rows-2 gap-2 sm:grid">
            @for (url of urls().slice(1, 3); track url; let index = $index) {
              <button
                type="button"
                class="bg-mist block min-h-0 overflow-hidden"
                (click)="open(index + 1)"
                [attr.aria-label]="'Відкрити фото ' + (index + 2)"
              >
                <img [src]="url" alt="" class="h-full w-full object-cover" loading="lazy" />
              </button>
            }
          </div>
        }
      </div>
    } @else {
      <div class="bg-mist text-muted flex aspect-[16/10] items-center justify-center text-sm">Фото скоро з’являться</div>
    }

    <p-dialog
      [visible]="current() !== null"
      (visibleChange)="!$event && current.set(null)"
      [modal]="true"
      [dismissableMask]="true"
      [header]="alt() + ': фото ' + ((current() ?? 0) + 1) + ' з ' + urls().length"
      [style]="{ width: 'min(64rem, calc(100vw - 2rem))' }"
    >
      @if (current() !== null) {
        <div class="relative">
          <img [src]="urls()[current()!]" [alt]="alt()" class="max-h-[75vh] w-full object-contain" />
          @if (urls().length > 1) {
            <button
              type="button"
              class="yc-btn absolute top-1/2 left-2 -translate-y-1/2 px-3"
              aria-label="Попереднє фото"
              (click)="step(-1)"
            >
              <ht-icon name="chevron-left" size="1rem" />
            </button>
            <button
              type="button"
              class="yc-btn absolute top-1/2 right-2 -translate-y-1/2 px-3"
              aria-label="Наступне фото"
              (click)="step(1)"
            >
              <ht-icon name="chevron-right" size="1rem" />
            </button>
          }
        </div>
      }
    </p-dialog>
  `,
})
export class PhotoGallery {
  readonly photos = input.required<Photo[]>();
  readonly alt = input('Фото');
  protected readonly urls = computed(() => this.photos().map((photo) => apiFile(photo.url)!));
  protected readonly current = signal<number | null>(null);

  protected open(index: number): void {
    this.current.set(index);
  }

  protected step(delta: number): void {
    const count = this.urls().length;
    this.current.update((index) => ((index ?? 0) + delta + count) % count);
  }
}
