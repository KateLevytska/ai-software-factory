import { ChangeDetectionStrategy, Component, inject, resource } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { CatalogApi } from '../../core/api/catalog.api';
import { HotelCard } from '../../shared/hotel-card';
import { StaySearch, type StaySearchValue } from '../../shared/stay-search';

/** The home page: the search of a stay and the popular hotels. */
@Component({
  selector: 'ht-home-page',
  imports: [StaySearch, HotelCard, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="relative isolate overflow-hidden">
      <img src="/brand/hero-background.webp" alt="" class="absolute inset-0 -z-10 h-full w-full object-cover" fetchpriority="high" />
      <div class="bg-ink/45 absolute inset-0 -z-10"></div>
      <div class="yc-container py-20 sm:py-28">
        <h1 class="text-paper max-w-2xl text-4xl sm:text-5xl">Знайдіть вільний номер на свої дати</h1>
        <p class="mt-4 max-w-xl text-lg text-neutral-100">
          Готелі мережі YourChoice по всій Україні. Ціна за ніч і за все проживання — одразу, без прихованих доплат.
        </p>
        <div class="yc-blur border-paper/40 bg-paper/90 mt-10 border p-3">
          <ht-stay-search [withQuery]="true" (searched)="find($event)" label="Пошук готелю" />
        </div>
      </div>
    </section>

    <section class="yc-container py-14" aria-labelledby="popular-heading">
      <div class="flex items-end justify-between gap-4">
        <div>
          <h2 id="popular-heading" class="text-2xl">Популярні готелі</h2>
          <p class="text-muted mt-1 text-sm">Найчастіше бронюють цього року</p>
        </div>
        <a routerLink="/hotels" class="yc-link text-sm">Усі готелі</a>
      </div>
      <div class="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        @if (popular.isLoading()) {
          @for (slot of [1, 2, 3]; track slot) {
            <div class="bg-mist aspect-[4/5] animate-pulse"></div>
          }
        } @else {
          @for (hotel of popular.value() ?? []; track hotel.id; let index = $index) {
            <ht-hotel-card [hotel]="hotel" [priority]="index < 3" />
          } @empty {
            <p class="text-muted">Готелі скоро з’являться.</p>
          }
        }
      </div>
    </section>

    <section class="border-line bg-mist border-t">
      <div class="yc-container grid gap-8 py-14 sm:grid-cols-3">
        <div>
          <h2 class="text-lg">Один номер — один гість</h2>
          <p class="text-muted mt-2 text-sm">Номер на ніч отримує лише одне бронювання: жодних подвійних поселень.</p>
        </div>
        <div>
          <h2 class="text-lg">Підтвердження готелем</h2>
          <p class="text-muted mt-2 text-sm">Рецепція підтверджує кожне бронювання, а ви бачите його стан у профілі та в сповіщеннях.</p>
        </div>
        <div>
          <h2 class="text-lg">Зміни без зайвих дзвінків</h2>
          <p class="text-muted mt-2 text-sm">Змініть дати, номер чи готель або скасуйте бронювання прямо в профілі.</p>
        </div>
      </div>
    </section>
  `,
})
export class HomePage {
  private readonly router = inject(Router);
  private readonly catalog = inject(CatalogApi);
  protected readonly popular = resource({ loader: () => this.catalog.popular() });

  protected find(search: StaySearchValue): void {
    void this.router.navigate(['/hotels'], { queryParams: { ...search } });
  }
}
