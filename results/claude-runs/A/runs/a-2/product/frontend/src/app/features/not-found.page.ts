import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'ht-not-found-page',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="yc-container py-24 text-center">
      <p class="text-6xl font-bold">404</p>
      <h1 class="mt-4 text-2xl">Сторінку не знайдено</h1>
      <p class="text-muted mt-2">Можливо, посилання застаріло. Почніть з пошуку готелю.</p>
      <a routerLink="/" class="yc-btn mt-8">На головну</a>
    </div>
  `,
})
export class NotFoundPage {}
