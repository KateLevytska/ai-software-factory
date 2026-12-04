import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** The frame of the sign-in pages: the owner's photo beside the form. */
@Component({
  selector: 'ht-auth-layout',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="grid min-h-[calc(100dvh-8rem)] lg:grid-cols-2">
      <div class="relative hidden lg:block">
        <img src="/brand/auth-background.webp" alt="" class="absolute inset-0 h-full w-full object-cover" />
        <div class="yc-blur bg-ink/55 text-paper absolute inset-x-0 bottom-0 p-10">
          <p class="text-2xl font-bold">Ваш вибір — ваш відпочинок.</p>
          <p class="mt-2 text-sm text-neutral-200">Готелі мережі YourChoice: бронюйте номер на свої дати без подвійних бронювань.</p>
        </div>
      </div>
      <div class="flex items-center justify-center px-4 py-12">
        <div class="w-full max-w-md">
          <h1 class="text-3xl">{{ heading() }}</h1>
          @if (lead()) {
            <p class="text-muted mt-2 text-sm">{{ lead() }}</p>
          }
          <div class="mt-8">
            <ng-content />
          </div>
        </div>
      </div>
    </div>
  `,
})
export class AuthLayout {
  readonly heading = input.required<string>();
  readonly lead = input('');
}
