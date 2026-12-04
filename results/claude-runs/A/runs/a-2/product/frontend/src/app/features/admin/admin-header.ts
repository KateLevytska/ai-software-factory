import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** The header of an admin page; the sections are in the main menu. */
@Component({
  selector: 'ht-admin-header',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="border-line bg-mist border-b">
      <div class="yc-container py-8">
        <p class="text-muted text-sm">Адміністрування</p>
        <div class="flex flex-wrap items-end justify-between gap-4">
          <h1 class="text-3xl">{{ heading() }}</h1>
          <ng-content />
        </div>
      </div>
    </section>
  `,
})
export class AdminHeader {
  readonly heading = input.required<string>();
}
